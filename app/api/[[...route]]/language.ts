import { Hono } from "hono";
import type { AppEnv } from "../../../lib/db";

const language = new Hono<AppEnv>();

language.get("/languages", async (c) => {
  const prisma = c.get("prisma");

  const languages = await prisma.language.findMany({
    select: {
      name: true,
      code: true,
      _count: {
        select: { speciesNames: true },
      }
    },
    orderBy: { name: "asc" }
  });

  return c.json(languages, 200);
});

export default language;