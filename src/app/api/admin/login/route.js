import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { buatSesi, hapusSesi, sesiSah } from '@/lib/server/sesi';

// In-memory rate limiter (per-deployment instance)
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 menit lockout

function getRateLimitKey(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  return ip;
}

function checkRateLimit(key) {
  const now = Date.now();
  const record = loginAttempts.get(key);
  
  if (!record) return { allowed: true, remaining: MAX_ATTEMPTS };
  
  // Reset if lockout has expired
  if (record.lockedUntil && now > record.lockedUntil) {
    loginAttempts.delete(key);
    return { allowed: true, remaining: MAX_ATTEMPTS };
  }
  
  // Currently locked out
  if (record.lockedUntil && now <= record.lockedUntil) {
    const minutesLeft = Math.ceil((record.lockedUntil - now) / 60000);
    return { allowed: false, remaining: 0, minutesLeft };
  }
  
  return { allowed: true, remaining: MAX_ATTEMPTS - record.attempts };
}

function recordFailedAttempt(key) {
  const now = Date.now();
  const record = loginAttempts.get(key) || { attempts: 0 };
  record.attempts += 1;
  
  if (record.attempts >= MAX_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_DURATION_MS;
  }
  
  loginAttempts.set(key, record);
}

function clearAttempts(key) {
  loginAttempts.delete(key);
}

export async function POST(request) {
  try {
    const rateLimitKey = getRateLimitKey(request);
    const rateCheck = checkRateLimit(rateLimitKey);
    
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Terlalu banyak percobaan login gagal. Akun dikunci selama ${rateCheck.minutesLeft} menit. Silakan coba lagi nanti.` 
        }, 
        { status: 429 }
      );
    }

    const body = await request.json();
    const { password, action } = body;

    // === Verify Session Token ===
    if (action === 'verify') {
      if (await sesiSah()) return NextResponse.json({ success: true });
      return NextResponse.json({ success: false, message: 'Sesi telah berakhir. Silakan login kembali.' }, { status: 401 });
    }

    // === Logout ===
    if (action === 'logout') {
      await hapusSesi();
      return NextResponse.json({ success: true });
    }

    // === Login ===
    const secureAdminPassword = process.env.ADMIN_PASSWORD;
    
    if (!secureAdminPassword) {
      return NextResponse.json(
        { success: false, message: 'ADMIN_PASSWORD belum dikonfigurasi di environment server.' }, 
        { status: 500 }
      );
    }

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Password tidak valid.' }, 
        { status: 400 }
      );
    }

    // Constant-time comparison to prevent timing attacks
    const inputBuffer = Buffer.from(password);
    const correctBuffer = Buffer.from(secureAdminPassword);
    
    const isMatch = inputBuffer.length === correctBuffer.length && 
                    crypto.timingSafeEqual(inputBuffer, correctBuffer);

    if (isMatch) {
      clearAttempts(rateLimitKey);
      
      // Sesi disimpan di cookie bertanda tangan, bukan di memori server
      await buatSesi();

      return NextResponse.json({ 
        success: true, 
        message: 'Login berhasil!'
      });
    } else {
      recordFailedAttempt(rateLimitKey);
      const remaining = MAX_ATTEMPTS - (loginAttempts.get(rateLimitKey)?.attempts || 0);
      
      return NextResponse.json(
        { 
          success: false, 
          message: remaining > 0 
            ? `Password salah! Sisa percobaan: ${remaining}` 
            : 'Password salah! Akun dikunci selama 15 menit.'
        }, 
        { status: 401 }
      );
    }
  } catch (error) {
    console.error('[Admin Login Error]:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan server.' }, 
      { status: 500 }
    );
  }
}
