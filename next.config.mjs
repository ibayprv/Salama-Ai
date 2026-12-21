/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    // Hanya gambar kosakata dari Supabase milik Salama AI yang boleh diproses
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL('/storage/v1/object/public/gambar-kata/**', process.env.NEXT_PUBLIC_SUPABASE_URL)]
      : [],
    // Nama file gambar selalu baru, jadi hasil perkecilan aman disimpan 31 hari
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Situs lain tidak bisa menampilkan Salama AI di dalam iframe (clickjacking)
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          // Browser tidak menebak-nebak jenis file
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
    ];
  },
};

export default nextConfig;
