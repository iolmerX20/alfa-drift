import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const races=sqliteTable("races",{
 code:text().primaryKey(),u0:text().notNull(),u1:text(),
 t0:integer().notNull(),t1:integer(),s0:text(),s1:text(),
 r0:integer().default(0),r1:integer().default(0),a0:integer(),a1:integer()
});
