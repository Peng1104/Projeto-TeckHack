import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

const SECRET_KEY = process.env.JWT_SECRET || 'chave-padrao-dev';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const decoded: any = jwt.verify(token, SECRET_KEY);
    
    const allScans = await prisma.scanResult.findMany({
      where: { userId: decoded.id },
      orderBy: { scannedAt: 'desc' }
    });

    const uniqueScans = [];
    const seenDomains = new Set();

    for (const scan of allScans) {
        if (!seenDomains.has(scan.domain)) {
            seenDomains.add(scan.domain);
            uniqueScans.push(scan);
        }
    }

    return NextResponse.json({ scans: uniqueScans });

  } catch (error) {
    return NextResponse.json({ error: 'Erro ao buscar dados' }, { status: 500 });
  }
}