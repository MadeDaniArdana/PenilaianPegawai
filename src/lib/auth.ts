import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { cariAkun } from "@/lib/cari-akun";
import { db } from "@/lib/db";
import { cocokSandi } from "@/lib/password";

/** Potongan hash: sesi lama otomatis batal bila kata sandi diganti atau direset. */
export const sidikSandi = (passwordHash: string) => passwordHash.slice(-16);

export const { auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { identitas: {}, password: {} },
      async authorize(c) {
        const password = String(c?.password ?? "");
        const user = await cariAkun(String(c?.identitas ?? ""));
        if (!user || !user.aktif || user.pegawai?.dihapusPada || user.satpam?.dihapusPada) return null;
        if (!(await cocokSandi(user.passwordHash, password))) return null;
        await db.user.update({ where: { id: user.id }, data: { terakhirLogin: new Date() } });
        return { id: user.id, sidik: sidikSandi(user.passwordHash) };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.sidik = (user as unknown as { sidik: string }).sidik;
      }
      return token;
    },
    session({ session, token }) {
      return { ...session, uid: token.sub, sidik: token.sidik as string };
    },
  },
});
