"use client";

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Check, RefreshCw, ImageOff } from 'lucide-react';
import { db } from '@/lib/supabase';
import { kunciGambar, urlGambar } from '@/lib/gambar';

const TAB = [
  ['tinjau', 'Perlu diperiksa'],
  ['tampil', 'Sudah tampil'],
  ['antre', 'Antrean'],
  ['gagal', 'Gagal'],
  ['tanpa', 'Tanpa gambar'],
];
const PER_HALAMAN = 24;

export default function PanelGambar({ words }) {
  const [daftar, setDaftar] = useState(null);
  const [tab, setTab] = useState('tinjau');
  const [batas, setBatas] = useState(PER_HALAMAN);
  const [petunjuk, setPetunjuk] = useState({});
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');

  const muat = useCallback(async () => {
    const { data, error } = await db.getGambarAdmin();
    if (error) setPesan(error.message);
    else setDaftar(data);
  }, []);

  useEffect(() => {
    const awal = setTimeout(muat, 0);
    // Pembuat gambar bekerja di belakang layar, jadi daftar disegarkan berkala.
    const jadwal = setInterval(muat, 20000);
    return () => { clearTimeout(awal); clearInterval(jadwal); };
  }, [muat]);

  const jalankan = async (aksi, kunci) => {
    setSibuk(true);
    setPesan('');
    const { error } = await db.aksiGambar({ aksi, kunci, petunjuk: petunjuk[kunci[0]] });
    if (error) setPesan(error.message);
    await muat();
    setSibuk(false);
  };

  if (!daftar) return <p className="text-sm text-slate-400 p-4">{pesan || 'Memuat gambar...'}</p>;

  // Satu gambar bisa dipakai beberapa kata yang artinya sama.
  const pemakai = {};
  words.forEach((w) => { (pemakai[kunciGambar(w)] ||= []).push(w.kata); });
  const terpakai = daftar.filter((g) => pemakai[g.kunci]);
  const isiTab = (t) => terpakai.filter((g) => g.status === t || (t === 'antre' && g.status === 'proses'));
  const semua = isiTab(tab);
  const terlihat = semua.slice(0, batas);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Saring status gambar">
        {TAB.map(([t, nama]) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => { setTab(t); setBatas(PER_HALAMAN); }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${tab === t
                ? 'bg-ocean-600 border-ocean-600 text-[#fff]'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
              }`}
          >
            {nama} ({isiTab(t).length})
          </button>
        ))}
      </div>

      {pesan && <p role="alert" className="text-sm font-semibold text-rose-500">{pesan}</p>}

      {tab === 'tinjau' && terlihat.length > 0 && (
        <div className="flex flex-wrap items-center gap-4">
          <button
            disabled={sibuk}
            onClick={() => jalankan('tampil', terlihat.map((g) => g.kunci))}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-[#fff] text-xs font-bold rounded-xl flex items-center space-x-1.5"
          >
            <Check className="h-4 w-4" />
            <span>Tampilkan {terlihat.length} gambar di halaman ini</span>
          </button>
          <span className="text-xs text-slate-400">Perbaiki dulu gambar yang salah, lalu setujui sisanya sekaligus.</span>
        </div>
      )}

      {semua.length === 0 && <p className="text-sm text-slate-400 p-8 text-center">Tidak ada gambar di bagian ini.</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {terlihat.map((g) => (
          <div key={g.kunci} className="glass-panel rounded-2xl overflow-hidden flex flex-col">
            {g.berkas && (tab === 'tinjau' || tab === 'tampil') && (
              <Image src={urlGambar(g.berkas)} alt={`Ilustrasi ${g.arti}`} width={384} height={384} className="w-full aspect-square object-cover" />
            )}
            <div className="p-4 space-y-3 flex-1 flex flex-col justify-end">
              <div>
                <h3 className="font-bold text-white text-lg leading-tight">{g.arti}</h3>
                <p className="text-xs text-slate-400">Dipakai kata: {pemakai[g.kunci].join(', ')}</p>
                {g.status === 'proses' && <p className="text-xs text-slate-400 mt-1">Sedang dibuat.</p>}
                {g.pesan && <p className="text-xs text-slate-400 mt-1 break-words">{g.pesan}</p>}
              </div>
              {g.status !== 'proses' && g.status !== 'antre' && (
                <input
                  type="text"
                  maxLength={300}
                  aria-label={`Petunjuk gambar ${g.arti}`}
                  value={petunjuk[g.kunci] ?? g.petunjuk}
                  onChange={(e) => setPetunjuk((p) => ({ ...p, [g.kunci]: e.target.value }))}
                  placeholder="Petunjuk, contoh: masjid dengan kubah hijau"
                  className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
                />
              )}
              <div className="flex flex-wrap gap-2">
                {g.status === 'tinjau' && (
                  <button disabled={sibuk} onClick={() => jalankan('tampil', [g.kunci])} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-[#fff] text-xs font-bold rounded-lg flex items-center space-x-1">
                    <Check className="h-3.5 w-3.5" /><span>Tampilkan</span>
                  </button>
                )}
                {g.status !== 'proses' && g.status !== 'antre' && (
                  <button disabled={sibuk} onClick={() => jalankan('ulang', [g.kunci])} className="px-3 py-2 bg-white/5 border border-white/10 disabled:opacity-50 text-slate-300 text-xs font-bold rounded-lg flex items-center space-x-1">
                    <RefreshCw className="h-3.5 w-3.5" /><span>{g.berkas ? 'Buat ulang' : 'Buat gambar'}</span>
                  </button>
                )}
                {g.status !== 'proses' && g.status !== 'tanpa' && (
                  <button disabled={sibuk} onClick={() => jalankan('tanpa', [g.kunci])} className="px-3 py-2 bg-white/5 border border-white/10 disabled:opacity-50 text-slate-300 text-xs font-bold rounded-lg flex items-center space-x-1">
                    <ImageOff className="h-3.5 w-3.5" /><span>Tanpa gambar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {semua.length > batas && (
        <button onClick={() => setBatas((b) => b + PER_HALAMAN)} className="px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 text-xs font-bold rounded-xl">
          Muat lagi ({semua.length - batas})
        </button>
      )}
    </div>
  );
}
