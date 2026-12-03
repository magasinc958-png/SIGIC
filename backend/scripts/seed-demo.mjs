import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../dist/generated/prisma/client.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const users = [
  {
    email: "admin.demo@sigic.test",
    password: process.env.DEMO_ADMIN_PASSWORD,
    nombre: "Administrador Demo",
    rol: "ADMINISTRACION",
  },
  {
    email: "directiva.demo@sigic.test",
    password: process.env.DEMO_DIRECTIVA_PASSWORD,
    nombre: "Directiva Demo",
    rol: "DIRECTIVA",
  },
  {
    email: "residente.demo@sigic.test",
    password: process.env.DEMO_RESIDENTE_PASSWORD,
    nombre: "Residente Demo",
    rol: "RESIDENTE",
  },
];

for (const user of users) {
  if (!user.password) throw new Error(`Missing password for ${user.email}`);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

try {
  for (const user of users) {
    const contrasenaHash = await bcrypt.hash(user.password, 12);
    const saved = await prisma.usuario.upsert({
      where: { email: user.email },
      update: {
        nombre: user.nombre,
        contrasenaHash,
        rol: user.rol,
        activo: true,
      },
      create: {
        nombre: user.nombre,
        email: user.email,
        contrasenaHash,
        rol: user.rol,
        ...(user.rol === "RESIDENTE"
          ? { residente: { create: { manzana: "Demo", villa: "Demo" } } }
          : user.rol === "ADMINISTRACION"
            ? { administrador: { create: {} } }
            : { directiva: { create: { cargo: "Directiva Demo" } } }),
      },
    });

    if (user.rol === "RESIDENTE") {
      await prisma.residente.upsert({
        where: { idUsuario: saved.idUsuario },
        update: {},
        create: { idUsuario: saved.idUsuario, manzana: "Demo", villa: "Demo" },
      });
    } else if (user.rol === "ADMINISTRACION") {
      await prisma.administrador.upsert({
        where: { idUsuario: saved.idUsuario },
        update: {},
        create: { idUsuario: saved.idUsuario },
      });
    } else {
      await prisma.directiva.upsert({
        where: { idUsuario: saved.idUsuario },
        update: { cargo: "Directiva Demo" },
        create: { idUsuario: saved.idUsuario, cargo: "Directiva Demo" },
      });
    }

    console.log(`Seeded ${user.email}`);
  }
} finally {
  await prisma.$disconnect();
}
