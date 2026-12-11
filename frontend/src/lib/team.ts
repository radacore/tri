// Desainer yang tampil di section "Real designers" di beranda.
// Isi `name` dan `photo` (mis. "/img/team/nama.jpg" di folder public) dengan data asli.
// Section hanya tampil di produksi bila minimal satu desainer sudah punya nama;
// di mode demo (PUBLIC_DEMO_CONTENT=1) kartu contoh selalu tampil.
export type Designer = { name: string; role: string; photo?: string; mark: string; tint: string; sp: string[] };
export const TEAM: Designer[] = [
  { name: '', role: 'Founder & creative director', mark: 'arches', tint: '#f1e3d3', sp: ['Brand strategy', 'Wordmarks'] },
  { name: '', role: 'Senior brand designer', mark: 'ring', tint: '#dfe7f1', sp: ['Geometric marks', 'Tech & SaaS'] },
  { name: '', role: 'Brand designer', mark: 'sun', tint: '#f3e6c9', sp: ['F&B', 'Packaging'] },
  { name: '', role: 'Type & motion designer', mark: 'mono', tint: '#e4e9dc', sp: ['Custom lettering', 'Animated logos'] },
];
