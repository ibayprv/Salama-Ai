import Image from 'next/image';
import { jumlahBilangan, urlGambar } from '@/lib/gambar';

// Kata bilangan digambar dengan kode, supaya jumlah buahnya selalu tepat.
function GambarBilangan({ jumlah, arti }) {
  const kolom = jumlah <= 3 ? jumlah : jumlah === 4 ? 2 : jumlah <= 6 ? 3 : jumlah <= 8 ? 4 : 5;
  const baris = Math.ceil(jumlah / kolom);
  const jarak = Math.min(52, 180 / kolom);
  const r = jarak * 0.38;
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`${arti}: ${jumlah} buah`} className="w-full h-full">
      <rect width="200" height="200" fill="#fff1cf" />
      {Array.from({ length: jumlah }, (_, i) => {
        const b = Math.floor(i / kolom);
        const isi = b === baris - 1 ? jumlah - b * kolom : kolom;
        const x = 100 + ((i % kolom) - (isi - 1) / 2) * jarak;
        const y = 104 + (b - (baris - 1) / 2) * jarak * 1.2;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill="#f59e2e" />
            <path d={`M${x} ${y - r}q${r * 0.3} ${-r * 0.7} ${r * 0.9} ${-r * 0.5}q${-r * 0.2} ${r * 0.6} ${-r * 0.9} ${r * 0.5}z`} fill="#3f8a6d" />
          </g>
        );
      })}
    </svg>
  );
}

export default function GambarKata({ word, berkas }) {
  const jumlah = jumlahBilangan(word);
  if (!jumlah && !berkas) return null;
  return (
    <div className="shrink-0 w-28 h-28 sm:w-36 sm:h-36 rounded-xl overflow-hidden">
      {jumlah ? (
        <GambarBilangan jumlah={jumlah} arti={word.arti} />
      ) : (
        <Image src={urlGambar(berkas)} alt={`Ilustrasi ${word.arti}`} width={144} height={144} className="w-full h-full object-cover" />
      )}
    </div>
  );
}
