import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';

const SECRET_KEY = process.env.JWT_SECRET || 'chave-padrao-dev';

// Atualizar Perfil
export async function PUT(req: Request) {
  try {
    const token = (await cookies()).get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    const decoded: any = jwt.verify(token, SECRET_KEY);

    const { username, email, password, newPassword } = await req.json();

    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 });

    // Se for mudar senha, verifica a atual
    let hashedPassword = user.password;
    if (newPassword) {
      const isMatch = await bcrypt.compare(password, user.password); // Senha atual deve vir no req
      if (!isMatch) return NextResponse.json({ error: 'Senha atual incorreta' }, { status: 400 });
      hashedPassword = await bcrypt.hash(newPassword, 10);
    }

    await prisma.user.update({
      where: { id: decoded.id },
      data: {
        username: username || user.username,
        email: email || user.email,
        password: hashedPassword
      }
    });

    // Atualiza cookies se mudou username
    if (username) (await cookies()).set('username', username);

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Erro ao atualizar. Email/User pode já existir.' }, { status: 500 });
  }
}

// Deletar Histórico (Completo ou Parcial)
export async function DELETE(req: Request) {
  try {
    const token = (await cookies()).get('token')?.value;
    if (!token) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    const decoded: any = jwt.verify(token, SECRET_KEY);

    const { scanId } = await req.json(); // Se vier scanId deleta um, senão deleta tudo

    if (scanId) {
      await prisma.scanResult.deleteMany({
        where: { id: scanId, userId: decoded.id }
      });
    } else {
      await prisma.scanResult.deleteMany({
        where: { userId: decoded.id }
      });
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Erro ao deletar' }, { status: 500 });
  }
}