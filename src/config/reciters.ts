/**
 * Quran reciters. Audio streams verse-by-verse (for highlighting and repeat) from EveryAyah,
 * with the Islamic Network CDN as an automatic fallback. Downloaded surahs play fully offline.
 */
export interface Reciter {
  id: string;
  name: string;
  nameAr: string;
  style: 'murattal' | 'mujawwad';
  everyAyah: string; // folder on everyayah.com/data/
  islamicNetwork: string; // edition on cdn.islamic.network
}

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', nameAr: 'مشاري راشد العفاسي', style: 'murattal', everyAyah: 'Alafasy_128kbps', islamicNetwork: 'ar.alafasy' },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', nameAr: 'عبد الباسط عبد الصمد', style: 'murattal', everyAyah: 'Abdul_Basit_Murattal_192kbps', islamicNetwork: 'ar.abdulbasitmurattal' },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', nameAr: 'محمود خليل الحصري', style: 'murattal', everyAyah: 'Husary_128kbps', islamicNetwork: 'ar.husary' },
  { id: 'minshawi', name: 'Mohamed Siddiq Al-Minshawi', nameAr: 'محمد صديق المنشاوي', style: 'murattal', everyAyah: 'Minshawy_Murattal_128kbps', islamicNetwork: 'ar.minshawi' },
  { id: 'sudais', name: 'Abdur-Rahman As-Sudais', nameAr: 'عبد الرحمن السديس', style: 'murattal', everyAyah: 'Abdurrahmaan_As-Sudais_192kbps', islamicNetwork: 'ar.abdurrahmaansudais' },
  { id: 'shuraym', name: 'Saud Ash-Shuraym', nameAr: 'سعود الشريم', style: 'murattal', everyAyah: 'Saood_ash-Shuraym_128kbps', islamicNetwork: 'ar.saoodshuraym' },
  { id: 'maher', name: 'Maher Al-Muaiqly', nameAr: 'ماهر المعيقلي', style: 'murattal', everyAyah: 'MaherAlMuaiqly128kbps', islamicNetwork: 'ar.mahermuaiqly' },
  { id: 'ajamy', name: 'Ahmed ibn Ali Al-Ajamy', nameAr: 'أحمد بن علي العجمي', style: 'murattal', everyAyah: 'ahmed_ibn_ali_al_ajamy_128kbps', islamicNetwork: 'ar.ahmedajamy' },
  { id: 'hudhaify', name: 'Ali Al-Hudhaify', nameAr: 'علي الحذيفي', style: 'murattal', everyAyah: 'Hudhaify_128kbps', islamicNetwork: 'ar.hudhaify' },
  { id: 'shaatree', name: 'Abu Bakr Ash-Shatri', nameAr: 'أبو بكر الشاطري', style: 'murattal', everyAyah: 'Abu_Bakr_Ash-Shaatree_128kbps', islamicNetwork: 'ar.shaatree' },
  { id: 'husary-mujawwad', name: 'Al-Husary (Mujawwad)', nameAr: 'الحصري (مجود)', style: 'mujawwad', everyAyah: 'Husary_Mujawwad_128kbps', islamicNetwork: 'ar.husarymujawwad' },
  { id: 'minshawi-mujawwad', name: 'Al-Minshawi (Mujawwad)', nameAr: 'المنشاوي (مجود)', style: 'mujawwad', everyAyah: 'Minshawy_Mujawwad_192kbps', islamicNetwork: 'ar.minshawimujawwad' },
];

export const getReciter = (id: string) => RECITERS.find((r) => r.id === id) ?? RECITERS[0];

const pad3 = (n: number) => String(n).padStart(3, '0');

/** Candidate URLs for one verse, tried in order until one plays. */
export function ayahAudioUrls(reciter: Reciter, surah: number, ayah: number, globalAyahId: number): string[] {
  return [
    `https://everyayah.com/data/${reciter.everyAyah}/${pad3(surah)}${pad3(ayah)}.mp3`,
    `https://cdn.islamic.network/quran/audio/128/${reciter.islamicNetwork}/${globalAyahId}.mp3`,
    `https://cdn.islamic.network/quran/audio/64/${reciter.islamicNetwork}/${globalAyahId}.mp3`,
    `https://cdn.islamic.network/quran/audio/192/${reciter.islamicNetwork}/${globalAyahId}.mp3`,
  ];
}

export const ayahFileName = (surah: number, ayah: number) => `${pad3(surah)}${pad3(ayah)}.mp3`;
