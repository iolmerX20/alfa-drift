"""Exercise the car cache and actual WebGL allocations across quality changes."""
from fleet_review import page_for, webgl


def observe(page):
    # Keep counters, never strong references to WebGL objects. A dropped JS
    # reference alone doesn't count as explicitly returning a buffer.
    page.add_init_script("""(() => {
      const proto=WebGL2RenderingContext.prototype
      const create=proto.createBuffer,remove=proto.deleteBuffer,live=new WeakSet()
      window.bufferCount=0
      proto.createBuffer=function(...args){
        const buffer=create.apply(this,args)
        if(buffer){live.add(buffer);window.bufferCount++}
        return buffer
      }
      proto.deleteBuffer=function(buffer){
        if(live.delete(buffer))window.bufferCount--
        return remove.call(this,buffer)
      }
    })()""")


def ready(page, level):
    page.wait_for_function("""q=>collection?.level===q && metro.quality===q &&
        !collection.previewBase && !collection.cabinPending && !collection.trimPending""",
        arg=level, polling=60, timeout=60000)
    # The two character files load independently of the fleet. Only compare
    # shader counts after the same quality is ready on every return to High.
    assert page.evaluate("Promise.all([staging.ready,Damage49.crew.ready])") == [True, True]


def check_missing_script(browser, url, query):
    def omit_legacy(page):
        # A missing optional script must not disable the independently
        # loaded R7 seats or interrupt the frame loop. No real network errors
        # are suppressed by the fixture.
        page.route('**/cockpit.js*', lambda r: r.fulfill(
            status=200, content_type='application/javascript', body=''))

    with page_for(browser, url, 2, 0, query, omit_legacy) as p:
        ready(p, 2)
        assert p.evaluate("typeof buildLegacyCockpit==='undefined'")
        result = p.evaluate("""()=>{
          if(sfx)$('sound').click()
          $('inspect43').click()
          document.querySelector('[data-inspect=cabin]').click()
          camera(12)
          const garage=studio.cabin && !!cockpit?.seat
          $('exit43').click()
          begin(0);view=1;d=176;clock=34;speed=20
          let painted=0
          const original=dashboard
          dashboard=(...args)=>{painted++;original(...args)}
          race(0);camera(clock);instruments(clock)
          const gl=R.getContext()
          return [garage,!!cockpit?.seat,painted,gl.getError(),gl.isContextLost()]
        }""")
        active = query == ''
        assert result == [active, active, int(not active), 0, False], result
        print('No legacy script', query or 'R7', result, flush=True)


def check_browser(browser, url, query):
    with page_for(browser, url, 2, 0, query, observe) as p:
        ready(p, 2)
        p.evaluate("""()=>{
          if(sfx)$('sound').click()
          window.check=(ok,step)=>{if(!ok)throw Error(step)}
          window.sharedDisposals=0
          for(const asset of [cube,sphere,plane,chrome,glow,models[0][0].g,
                ...Object.values(collection.coach.groups[0]),
                ...Object.values(collection.cabins?.groups[0]||{})])
            asset.addEventListener('dispose',()=>window.sharedDisposals++)
          // A normal car selection only detaches a cached rig. A partial
          // Priora upgrade invalidates just its entry, even when off screen.
          const gt=hero.rig
          choose(3)
          let deleted=0
          hero.rig.paint.addEventListener('dispose',()=>deleted++)
          choose(0)
          check(hero.rig===gt&&!deleted,'garage cache')
          mountCollection(collection,true)
          check(hero.rig===gt&&deleted===1&&!hero.cache[3],'partial upgrade')
          // A quality change can finish while another car is still downloading.
          const delayed=models[6]
          try{
            models[6]=null
            selectCar(hero,6)
            mountCollection(collection)
            check(hero.choice===6&&hero.rig?.index===0,'lost pending selection')
          }finally{models[6]=delayed}
          selectCar(hero,hero.choice)
          check(hero.rig?.index===6,'late car skipped')
          builds[0][1]=2
          choose(2);choose(0);begin(0)
          clock=33;d=176;speed=30;x=1.14;bot=[195,211]
          window.setQuality=q=>{
            $('worldDetail').value=String(q)
            $('worldDetail').dispatchEvent(new Event('change'))
          }
          const finishes=new Map()
          window.inspectFleet=()=>{
            // Repeat once so both sides of any lazy render targets are warm.
            for(const viewId of [0,1,0,0,1,0]){
              view=viewId;race(0);camera(clock)
            }
            check(!!cockpit.seat===!!collection.cabins,'wrong cabin')
            check(Damage49.crew.file?.quality===collection.level,'stale pit crew')
            check(hero.rig.index===0&&hero.rig.wheels.wheel_fl.userData.rim===2,'kit')
            // A stable count alone can hide a full shader rebuild every time.
            const programs=R.properties.get(hero.rig.paint).programs
            check(programs?.size,'car paint not rendered')
            const seen=finishes.get(collection.level)
            if(seen)check([...programs.values()].some(program=>seen.has(program)),'cold paint shader')
            else finishes.set(collection.level,new WeakSet(programs.values()))
            check(traffic.length===3&&traffic.every(o=>o.userData.lightPools.length===2&&
              o.userData.lightPools.every(m=>o.children.some(c=>c.material===m))),'lost traffic lights')
            check(!window.sharedDisposals,'released shared asset')
            const gl=R.getContext()
            check(!gl.isContextLost()&&!gl.getError(),'WebGL')
            return {buffers:window.bufferCount,...R.info.memory,programs:R.info.programs.length}
          }
        }""")
        assert p.evaluate("!!collection.cabins") == (query == '')
        p.evaluate("inspectFleet()")
        # Cover all three levels before comparing identical warm cycles.
        samples = []
        for _ in range(3):
            for q in (0, 1, 2):
                p.evaluate("q=>setQuality(q)", q)
                ready(p, q)
                state = p.evaluate("inspectFleet()")
            samples.append(state)
        assert samples[0]['buffers'] > 0
        assert samples[0] == samples[1] == samples[2], samples
        p.evaluate("[0,2,1,0,1].forEach(setQuality)")
        ready(p, 1)
        p.evaluate("inspectFleet()")
        p.evaluate("[2,0,1,0,2].forEach(setQuality)")
        ready(p, 2)
        rapid = p.evaluate("inspectFleet()")
        assert rapid == samples[-1], (rapid, samples[-1])
        print('Stable on returning to High', query or 'R7', samples[-1], flush=True)


if __name__ == '__main__':
    with webgl() as (browser, url):
        for variant in ('', '&r7=0'):
            check_browser(browser, url, variant)
            check_missing_script(browser, url, variant)
