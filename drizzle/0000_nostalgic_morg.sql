CREATE TABLE `races` (
	`code` text PRIMARY KEY NOT NULL,
	`u0` text NOT NULL,
	`u1` text,
	`t0` integer NOT NULL,
	`t1` integer,
	`s0` text,
	`s1` text,
	`r0` integer DEFAULT 0,
	`r1` integer DEFAULT 0,
	`a0` integer,
	`a1` integer
);
