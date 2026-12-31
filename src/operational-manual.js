// Reference procedures proposed for adoption by KOMPAK. No workflow/RPC changes.
// Content is public source code: never include credentials, actual personal data or confidential instructions.
import {GUIDE_RELEASE} from './role-workflows.js';
export const MANUAL_VERSION=GUIDE_RELEASE.version;
export const MANUAL_NOTICE='Rancangan SOP internal; berlaku setelah disetujui pengurus KOMPAK. Sesuaikan dengan regulasi event dan keputusan technical meeting. Checklist bukan persetujuan sistem, bukti transaksi, atau dokumen yang sudah disahkan.';
export const MANUAL_TABS=[
 ['workflow','Alur kerja'],
 ['usage','Panduan penggunaan'],
 ['sop','SOP turnamen'],
 ['roles','Tugas & wewenang'],
 ['checklists','Checklist operasional'],
 ['maintenance','Pemeliharaan & keberlanjutan'],
 ['release','Pembaruan versi']
];
const A='admin',P='panitia',O='operator',F='participant',G='public';
const INTERNAL=[A,P,O],TEAM=[A,P,F],ALL=[A,P,O,F,G];
const make=(id,title,stage,roles,owner,prereq,steps,output,gate,menu)=>({id,title,stage,roles,owner,prereq,steps,output,gate,menu});
export const PROCEDURES=[
 make('SOP-01','Persiapan dan pembentukan event','Persiapan',INTERNAL,'Admin Utama; panitia menyiapkan kebutuhan.',
 'Ada penanggung jawab, jadwal dan konsep turnamen yang disetujui.',
 ['Tetapkan regulasi, kategori, kuota, batas roster, wilayah lokal/luar, pendamping, sistem gugur, biaya, mekanisme penalti, kartu dan keberatan. Maksimum pemain luar daerah mengikuti konfigurasi yang ditetapkan; jangan mengubah regulasi setelah peserta masuk.','Susun anggaran, lokasi dan jadwal, petugas, fasilitas medis, prosedur keadaan darurat, akses internet dan alternatif pencatatan.','Buat event Draf; isi batas pendaftaran/revisi dalam WIB, lokasi, instruksi pembayaran, poster dan informasi publik. Admin unggah PDF resmi melalui Kelola tata tertib (PDF). Uji menggunakan event simulasi/staging.','Pengurus menyetujui kesiapan. Admin membuka pendaftaran dan membagikan tautan resmi.'],
 ['Regulasi yang ditetapkan; rencana anggaran dan jadwal; daftar petugas; tautan publik.'],
 'Jangan membuka pendaftaran sebelum regulasi, biaya, batas waktu, petugas dan sarana siap.','events'),
 make('SOP-02','Akun, pembagian tugas dan uji kesiapan','Persiapan',INTERNAL,'Admin Utama; panitia/operator melakukan uji akses.',
 'Event dibuat dan petugas ditetapkan.',
 ['Buat akun petugas dari Manajemen pengguna; gunakan email aktif, password pribadi dan peran sesuai tugas.','Tugaskan akun pada event yang tepat. Minta petugas mengganti password awal dan menguji login.','Uji akses panitia/operator, official melalui tautan privat, portal, jam server, bukti pembayaran, QR, dan satu lembar cetak di perangkat nyata.','Catat hasil uji, perangkat cadangan dan jalur eskalasi; atur ulang penugasan jika diperlukan.'],
 ['Daftar penugasan, berita/catatan uji kesiapan dan kontak penanggung jawab (disimpan terbatas).'],
 'Akses yang salah perlu diperbaiki sebelum menerima data peserta; jangan berbagi akun bersama.','users'),
 make('SOP-03','Pendaftaran tim dan pengelolaan mandiri','Pendaftaran',ALL,'Official/manajer tim; panitia membantu, Admin Utama melakukan pengawasan.',
 'Event sedang membuka pendaftaran, kuota dan batas waktu tersedia.',
 ['Buka tautan publik, baca regulasi, pilih Daftar tim dan Download tata tertib (PDF); peserta tidak memerlukan akun, password atau OTP.','Isi identitas tim, nama official dan kontak WhatsApp, pendamping, roster pemain, nomor punggung, domisili/status, sesuai aturan. Pilih foto/dokumen jika diperlukan dan berikan persetujuan yang sesuai.','Kirim pendaftaran satu kali. Simpan tanda terima, link pelacakan dan tautan pengelolaan privat di tempat aman. Tautan pengelolaan tidak boleh disebar ke publik.','Jika jaringan terputus, periksa status/receipt dan hubungi petugas sebelum mengirim ulang. Revisi melalui tautan privat; tata tertib tetap tersedia pada formulir Edit tim. Edit selama batas revisi dan sebelum drawing sesuai status kelayakan.'],
 ['Data registrasi pada aplikasi; ID registrasi; tanda terima; tautan privat disimpan official sendiri.'],
 'Pendaftaran diterima bukan berarti tim resmi. Tidak ada verifikasi WhatsApp otomatis. Jangan memakai akun petugas untuk pendaftaran publik.','registrations'),
 make('SOP-04','Verifikasi roster dan pemeriksaan kelayakan','Pendaftaran',TEAM,'Panitia memeriksa; Admin Utama menangani pengecualian yang berwenang; official melengkapi.',
 'Tim telah mendaftar, event belum terkunci drawing.',
 ['Buka Pendaftaran → Detail. Periksa daftar pemain, nomor punggung, jumlah roster, batas luar daerah, pendamping, informasi kontak dan dokumen menurut regulasi.','Cocokkan identitas secara manual. Indikasi nama/domisili sama adalah penanda pemeriksaan, bukan bukti orang yang sama. Data yang kurang diberi alasan dan dikembalikan untuk revisi.','Tetapkan kelayakan disetujui/ditolak/menunggu sesuai hasil pemeriksaan. Jika revisi khusus diperlukan, Admin Utama menetapkan jadwal dan alasan; roster yang berubah diperiksa kembali.','Periksa status pembayaran secara terpisah. Tim masuk daftar resmi setelah disetujui dan lunas.'],
 ['Daftar verifikasi, catatan alasan, DSP roster, status kelayakan.'],
 'Jangan menyetujui identitas meragukan atau memaksa revisi setelah drawing. Foto/dokumen identitas bersifat privat.','registrations'),
 make('SOP-05','Pembayaran, penerimaan biaya dan koreksi','Pendaftaran',TEAM,'Admin Utama mencocokkan pembayaran aktual; official mengirim bukti; panitia tidak menandai lunas.',
 'Regulasi biaya dan instruksi pembayaran diketahui peserta.',
 ['Official mengikuti metode pembayaran yang ditetapkan dan mengunggah bukti melalui Detail/tautan privat.','Admin cocokkan bukti dengan penerimaan aktual, tanggal, tim dan nominal; bukti yang dikirim bukan bukti bahwa dana telah masuk.','Jika benar, tandai lunas; jika tidak, tetap menunggu atau tolak dengan alasan. Tarif nol ditangani sesuai status sistem. Periksa penerimaan bersih dan bukti penerimaan setelah status lunas.','Jangan mencatat kembali biaya lunas sebagai pemasukan lain. Koreksi transaksi sesuai data asli dan jejak audit; jangan membuat transfer fiktif.'],
 ['Status pembayaran, referensi dan bukti yang valid, rekap penerimaan; bukti penerimaan yang diperiksa.'],
 'Jika dana belum diterima, jangan mengesahkan lunas. Sistem tidak melakukan pembayaran/pengembalian bank otomatis.','registrations'),
 make('SOP-06','Penutupan pendaftaran dan technical meeting','Penutupan daftar',TEAM,'Admin Utama menutup registrasi; panitia menyelenggarakan meeting; official hadir/mendelegasikan.',
 'Batas pendaftaran dan revisi dipastikan; calon peserta diperiksa.',
 ['Tutup daftar sesuai jadwal. Selesaikan pemeriksaan roster dan pembayaran; periksa minimal dua tim resmi serta masa revisi umum/khusus.','Buka Technical meeting; isi jadwal WIB, lokasi, agenda, regulasi teknis, keputusan dan daftar kehadiran official.','Bahas drawing, jadwal, aturan pertandingan, penalti, disiplin, WO, keberatan, serta keselamatan. Catat keputusan dan siapa yang mengesahkannya.','Cetak berita acara meeting dan rekap peserta; dapatkan pengesahan sesuai ketentuan KOMPAK.'],
 ['Daftar tim resmi, daftar hadir, berita acara dan keputusan technical meeting.'],
 'Jangan kunci drawing saat masa revisi belum selesai atau daftar tim resmi belum disepakati.','meeting'),
 make('SOP-07','Drawing, bagan dan penjadwalan pertandingan','Penutupan daftar',INTERNAL,'Panitia yang ditugaskan/Admin Utama; operator memeriksa jadwal.',
 'Pendaftaran serta revisi ditutup; minimal dua tim resmi; hasil meeting tersedia.',
 ['Buka Drawing & bagan; pilih acak atau masukkan urutan sesuai keputusan meeting. Periksa peserta, bye dan susunan sebelum klik Kunci drawing. Sistem gugur terkunci setelah drawing.','Periksa bagan hasil, jumlah laga, aturan perebutan juara III (jika digunakan) dan nama tim.','Match Center → Buat jadwal otomatis: pilih jam mulai, lapangan, durasi, jeda dan waktu istirahat. Periksa benturan orang/lapangan dan tanggal; terapkan hanya setelah pratinjau disetujui.','Periksa jadwal manual untuk penyesuaian sah; publikasi pengumuman oleh Admin Utama.'], 
 ['Bagan per babak, jadwal yang disahkan, catatan keputusan dan pengumuman.'],
 'Jangan mencoba mengganti atau mengulang drawing lewat database produksi. Jika ada kesalahan mendasar, eskalasi ke Admin Utama dan pengurus.','drawing'),
 make('SOP-08','Penerbitan nametag dan dokumen peserta','Persiapan laga',TEAM,'Admin Utama/panitia menerbitkan kartu; official mencetak milik tim sendiri.',
 'Tim resmi (disetujui dan lunas); event tidak draf/ditunda/dibatalkan/diarsip.',
 ['Cetak & Dokumen → Nametag: pilih satu orang, tim, atau seluruh tim resmi untuk panitia/Admin Utama. Periksa foto, identitas dan logo yang benar.','Pilih ukuran sesuai penggunaan; cetak A4 skala 100%, margin 12 mm, tanpa header/footer. Ukur satu lembar uji. Cetak kelompok berikutnya jika lebih dari 80 kartu.','Periksa QR pemain menggunakan kamera HP dan akun petugas. QR bukan identitas fisik atau izin mengakses data peserta tanpa hak. Gunakan DSP dan pengecekan fisik.','Serahkan kartu kepada official yang benar; jangan sebarkan PDF roster atau foto privat di grup publik. Jika data berubah, periksa kembali status dan cetak ulang bila berhak.'],
 ['ID Card per peserta, DSP roster, catatan penyerahan yang dibuat panitia.'],
 'Kartu hanya untuk tim resmi; kartu bukan bukti kelayakan setelah status berubah. Operator tidak mencetak seluruh data pribadi roster.','print-center'),
 make('SOP-09','Penugasan perangkat, DSP dan pemeriksaan pra-laga','Hari pertandingan',[A,P,O,F],'Panitia mengatur perangkat; official/petugas menyusun DSP; panitia/operator memverifikasi.',
 'Drawing/jadwal tersedia, laga pending, kedua tim jelas.',
 ['Panitia buka Match Center → Buka laga → Atur penugasan. Cocokkan wasit, pengawas dan meja pertandingan.','Official/petugas menyusun starter dan cadangan sesuai roster yang berwenang. Catat keputusan disiplin sebelum memilih pemain.','Pengecekan identitas dan kehadiran oleh petugas: gunakan DSP, kartu, verifikasi fisik; QR opsional untuk membuka data pemain pada halaman petugas.','Pastikan wasit ditugaskan, DSP siap dan kehadiran kedua daftar diverifikasi. Mulai Match Center hanya saat kondisi lapangan dan keselamatan siap.'],
 ['DSP pertandingan, daftar verifikasi hadir dan penugasan wasit/perangkat.'],
 'Jangan menandai hadir pemain yang tidak hadir; jangan memulai laga yang belum memenuhi syarat. Jika cedera/darurat, hentikan sesuai prosedur lapangan dan panggil bantuan.','matchday'),
 make('SOP-10','Pencatatan pertandingan, hasil akhir dan statistik','Hari pertandingan',INTERNAL,'Operator/panitia mencatat, wasit/pengawas mengonfirmasi, Admin Utama menangani koreksi final.',
 'Laga aktif; perangkat, DSP dan kehadiran lengkap untuk mode detail.',
 ['Pilih fase pertandingan; catat gol, gol bunuh diri, kartu kuning/merah sesuai keputusan wasit. Skor detail dihitung dari kejadian.','Jika input keliru gunakan Koreksi kejadian dengan alasan; cek ID/laga dan hasil terkini ketika revisi berubah atau jaringan putus. Jangan memasukkan skor manual untuk mode detail.','Sahkan hasil setelah wasit mengonfirmasi. Jika seri, isi adu penalti menurut regulasi. Hasil akhir mengisi bagan berikutnya. Laga lama/manual dapat menggunakan menu Pertandingan.','Catat WO sesuai keputusan resmi dan alasan. Pada mode detail pastikan kejadian sah dikoreksi sebelum WO jika sistem mengharuskan. Hasil final hanya dapat dibuka kembali oleh Admin jika event berjalan dan laga lanjutan belum dimulai.'],
 ['Riwayat kejadian, hasil final/penalti/WO, berita acara laga yang diperiksa, statistik laga final.'],
 'Jika hasil bertentangan dengan catatan wasit, tahan finalisasi sampai diperiksa. Jangan mengulang pengiriman buta ketika jaringan gagal.','matchday'),
 make('SOP-11','Disiplin, keberatan dan komunikasi hasil','Hari pertandingan',ALL,'Panitia menetapkan keputusan disiplin; Admin Utama menyampaikan pengumuman; official menempuh jalur keberatan.',
 'Ada keputusan wasit, insiden atau keberatan yang tercatat.',
 ['Pisahkan catatan kejadian dari keputusan disiplin. Ambang kartu menunjukkan kebutuhan pemeriksaan, bukan skors otomatis. Panitia mencatat keputusan dengan alasan berdasarkan regulasi event.','Official menyampaikan keberatan melalui jalur resmi yang telah ditetapkan; panitia memeriksa bukti dan mencatat keputusan serta pihak yang mengesahkan. Jangan membuat keputusan dari statistik saja.','Periksa hasil dan jadwal publik; Admin menerbitkan pengumuman yang telah dikonfirmasi tanpa mempublikasikan identitas pribadi.','Jika perlu koreksi skor final, hubungi Admin Utama dan periksa batas re-open. Jika laga berikutnya sudah berjalan/selesai, jangan mengubah hasil langsung di database.'],
 ['Keputusan disiplin/keberatan, alasan, bukti yang relevan, pengumuman resmi.'],
 'Tidak ada aturan protes atau skors otomatis yang mengganti peraturan turnamen; pertahankan catatan keputusan.','stats'),
 make('SOP-12','Penundaan, pembatalan dan pengembalian biaya','Kondisi khusus',TEAM,'Admin Utama setelah keputusan pengurus; panitia menyampaikan informasi; official mengecek status.',
 'Ada keputusan resmi atas penundaan/pembatalan dan alasan.',
 ['Event futsal → Tunda event atau Batalkan event; isi alasan dan jadwal baru bila sudah disepakati. Perhatikan kontrol buka/tutup pendaftaran yang tersedia.','Untuk penundaan, informasikan perubahan kepada tim; setelah siap, pilih Aktifkan kembali dengan keputusan baru. Pembatalan bersifat final; jangan mencoba membuka lagi event batal.','Jika ada pengembalian biaya, realisasikan pembayaran sesuai keputusan lalu catat refund aktual di Keuangan & sponsor dengan bukti/referensi yang unik. Periksa sisa refundable.','Simpan keputusan, riwayat tim, transaksi dan arsip. Hapus hanya draf kosong yang benar-benar tidak digunakan.'],
 ['Alasan penundaan/pembatalan, keputusan jadwal, daftar pengembalian aktual dan bukti, pengumuman/arsip.'],
 'Jangan mencatat refund sebelum realisasi atau menghapus histori. Event ditunda/batal/arsip membatasi akses dan perubahan.','events'),
 make('SOP-13','Penutupan pertandingan, juara dan penghargaan','Penutupan event',INTERNAL,'Admin Utama menutup event; panitia/operator menyelesaikan hasil.',
 'Seluruh laga final atau bye menurut bagan.',
 ['Periksa hasil final, bagan, juara I/II/III jika tersedia, statistik gol dan kartu; cocokkan dengan berita acara yang telah disahkan.','Ubah event menjadi Selesai hanya setelah hasil disepakati. Cek penghargaan; catat pemain/kiper terbaik dan fair play bila ditetapkan oleh panitia sesuai regulasi.','Cetak sertifikat berdasarkan hasil akhir; tautan verifikasi bersumber dari event. Buat daftar penerima dan minta pengesahan pihak berwenang.','Publikasikan pengumuman yang disetujui dengan menjaga privasi peserta.'],
 ['Rekap akhir, hasil juara, keputusan penghargaan, sertifikat dan bukti pengesahan.'],
 'Statistik pemain dari laga skor manual tidak otomatis tersedia. Jangan menyatakan sertifikat sebagai dokumen sah sebelum disahkan.','reports'),
 make('SOP-14','Keuangan, sponsorship dan LPJ','Penutupan event',[A],'Admin Utama/bendahara organisasi sesuai penugasan.',
 'Bukti penerimaan/pengeluaran dan keputusan refund telah dihimpun.',
 ['Cocokkan biaya pendaftaran lunas, sponsor/pemasukan lain, pengeluaran, refund, RAB, dan saldo dengan bukti kas/bank. Jangan menggandakan pemasukan pendaftaran.','Catat realisasi dan koreksi transaksi dengan alasan; simpan bukti asli pada penyimpanan terbatas menurut kebijakan organisasi.','Laporan & arsip → Edit LPJ. Lengkapi narasi, hasil event, ringkasan keuangan, lampiran dan bukti pertanggungjawaban. Cetak/ekspor untuk pemeriksaan.','Ajukan pengesahan LPJ kepada pengurus berwenang. Simpan salinan final, bukti asli, nomor referensi, dan rekap audit.'],
 ['LPJ disahkan, register bukti, rekap transaksi dan refund, arsip laporan dan persetujuan.'],
 'Aplikasi menghitung rekap; LPJ tidak otomatis disahkan. Jangan memberikan akses keuangan kepada akun panitia/operator/official.','reports'),
 make('SOP-15','Arsip, evaluasi dan keberlanjutan event','Penutupan event',INTERNAL,'Admin Utama dan pengurus/panitia menata arsip dan evaluasi.',
 'Event selesai atau batal; dokumen dan bukti sudah diperiksa.',
 ['Tinjau daftar peserta, drawing, jadwal, DSP, hasil, keputusan, penghargaan dan laporan. Pisahkan dokumen publik dari dokumen identitas/proof privat.','Catat evaluasi: kendala, penyebab, tindak lanjut, penanggung jawab dan batas waktu penyelesaian. Gunakan format register referensi pada Pemeliharaan & keberlanjutan.','Admin arsipkan event setelah proses selesai. Cadangkan database/Storage dan file laporan; terapkan masa simpan yang disepakati, bukan hapus ad hoc.','Untuk event berikutnya, gunakan event baru dengan regulasi sendiri. Data lama dipertahankan sebagai riwayat; revalidasi roster dan biaya event baru.'],
 ['Arsip event, evaluasi, register tindak lanjut, daftar cadangan dan dokumen final.'],
 'Jangan menyebarkan data privat atau menggunakan kembali keputusan lama tanpa pemeriksaan.','reports'),
 make('SOP-16','Gangguan koneksi dan rekonsiliasi data','Kondisi khusus',ALL,'Masing-masing pengguna melaporkan; panitia/operator menangani operasional; Admin Utama mengoordinasi pemulihan.',
 'Terjadi gangguan jaringan, gagal simpan, status tidak konsisten atau aplikasi tidak bisa dibuka.',
 ['Hentikan pengiriman ulang. Catat waktu WIB, event/laga/registrasi, pesan error dan langkah terakhir tanpa mencantumkan password atau tautan rahasia.','Cek koneksi/perangkat dan status sinkron otomatis. Saat formulir terbuka, isian tidak ditimpa; jika konflik revisi, catat perubahan penting lalu tutup dan buka data terbaru. Periksa receipt pendaftaran atau riwayat kejadian/skor sebelum mencoba kembali. Gunakan catatan manual resmi sementara untuk pertandingan, jangan menyatakan bahwa aplikasi menyimpan offline.','Laporkan ke panitia/Admin; satu petugas ditetapkan untuk rekonsiliasi catatan manual dengan data server saat koneksi pulih. Ulangi hanya transaksi yang dipastikan belum tersimpan.','Jika gangguan berlanjut, Admin memutuskan tindak lanjut operasional sesuai pengurus dan mengumumkan perubahan bila perlu. Simpan log insiden/tindakan tanpa data rahasia.'],
 ['Register gangguan, catatan manual yang disahkan, rekonsiliasi dan tindak lanjut.'],
 'Jangan melakukan reset, migrasi ulang atau mengubah database untuk mengatasi gagal koneksi tanpa diagnosis dan backup.','guide')
];

// Matrix of application access, not legal or organizational delegation.
// Values: K manage, T own team, R read permitted information, S support/off-app, - not available.
const row=(id,task,cells,note)=>({id,task,cells,note});
export const AUTHORITY=[
 row('event','Membuat event, regulasi dan status event',['K','S','R','R','R'],'Admin menetapkan regulasi, mengelola PDF tata tertib dan status; publik hanya event yang dipublikasikan.'),
 row('users','Akun, peran dan penugasan petugas',['K','–','–','–','–'],'Admin Utama; masing-masing petugas menggunakan akun sendiri.'),
 row('reg','Daftar / revisi roster dan foto tim',['K','S','–','T','S'],'Pengunjung dapat mendaftar tanpa login; pengelolaan tim memerlukan tautan privat. Panitia memeriksa, bukan mengedit data milik tim.'),
 row('valid','Verifikasi kelayakan peserta',['K','K','–','T','–'],'Official melihat status timnya; tidak menyetujui sendiri.'),
 row('pay','Verifikasi pembayaran / refund',['K','S','–','T','–'],'Admin mencocokkan pembayaran aktual, official mengunggah bukti/memantau.'),
 row('branding','Logo organisasi, poster dan pengumuman',['K','S','R','R','R'],'Logo dan foto tim dikelola tim/Admin; data privat bukan konten publik.'),
 row('meeting','Technical meeting dan daftar hadir',['K','K','S','S','–'],'Panitia mencatat agenda, keputusan dan status hadir; official berpartisipasi.'),
 row('draw','Drawing, penugasan perangkat dan jadwal',['K','K','R','R','R'],'Operator/official/publik melihat jadwal dan bagan sesuai akses, bukan mengubah.'),
 row('ids','Nametag dan DSP roster',['K','K','–','T','–'],'Cetak tim resmi; roster privat dibatasi. Cetak kartu massal admin/panitia.'),
 row('dsp','Susun DSP pertandingan',['K','K','K','T','–'],'Official terbatas pada laga dan pemain tim sendiri; pemeriksaan hadir oleh petugas.'),
 row('check','Verifikasi hadir / QR pemain',['K','K','K','S','–'],'QR membuka data petugas berwenang; wajib cocokkan kehadiran fisik.'),
 row('score','Kejadian laga, skor dan hasil akhir',['K','K','K','R','R'],'Berwenang hanya pada event yang ditugaskan; publik menerima hasil yang ditampilkan.'),
 row('reopen','Buka kembali skor final',['K','S','S','–','–'],'Hanya Admin Utama sesuai kondisi laga dan event; catat alasan.'),
 row('discipline','Keputusan disiplin / skors',['K','K','S','S','–'],'Keputusan sesuai regulasi; statistik hanya peringatan.'),
 row('awards','Penetapan penghargaan dan sertifikat',['K','S','R','R','R'],'Admin mencatat penghargaan; sertifikat setelah final.'),
 row('finance','Anggaran, sponsor, transaksi dan LPJ',['K','–','–','–','–'],'Menu keuangan/LPJ hanya Admin Utama; nominal harus sesuai bukti.'),
 row('docs','Dokumen pertandingan, jadwal/bagan',['K','K','K','T','R'],'Akses data internal sesuai event/laga; publik melihat informasi publik.'),
 row('archive','Arsip dan pemeliharaan sistem',['K','S','S','–','–'],'Admin Utama; kegiatan teknis perlu persetujuan dan backup.')
];
export const ROLE_COLUMNS=[A,P,O,F,G];
export const ACCESS_LABEL={'K':'Kelola','T':'Tim sendiri','R':'Lihat','S':'Dukung / lapor','–':'—'};
export const ROLE_DUTIES={
 admin:{title:'Admin Utama',responsibilities:['Menetapkan event, batas waktu, akun dan penugasan sesuai keputusan pengurus.','Memverifikasi pembayaran, mengelola keuangan, sponsor dan refund berdasarkan bukti aktual.','Mengelola koreksi final, penutupan event, penghargaan, LPJ, arsip, backup dan pengamanan akses.','Mengawasi SOP dan eskalasi gangguan; tidak menyerahkan secret atau password pada petugas lain.'],handoff:'Serahkan penugasan, status event, register insiden dan laporan resmi. Pengurus menetapkan pengganti Admin dengan akses pribadi.'},
 panitia:{title:'Panitia',responsibilities:['Memeriksa kelayakan, dokumen dan kelengkapan peserta di event penugasan.','Mencatat technical meeting, kunci drawing sesuai keputusan, jadwal dan penugasan perangkat pertandingan.','Memeriksa DSP/kehadiran, mencetak kartu/dokumen yang berhak, mencatat hasil dan keputusan disiplin.','Melaporkan masalah pembayaran, koreksi final, akun, keuangan dan status event kepada Admin Utama.'],handoff:'Daftar tim resmi, berita acara, jadwal, DSP, laporan insiden dan catatan pertandingan yang disahkan.'},
 operator:{title:'Operator pertandingan',responsibilities:['Memeriksa pasangan tim, jadwal, DSP, kehadiran dan perangkat pada laga penugasan.','Mencatat fase, gol, kartu, koreksi kejadian, hasil akhir/penalti sesuai keputusan wasit.','Mencetak berita acara, DSP laga dan dokumen jadwal yang berhak; cek hasil publik terkini.','Tidak mengubah regulasi/drawing/jadwal/keuangan atau membuka skor final; laporkan kesalahan ke Admin.'],handoff:'Catatan hasil disahkan, insiden skor/kartu/WO, pertandingan yang masih tertunda dan tindak lanjut.'},
 participant:{title:'Official / manajer tim',responsibilities:['Mendaftarkan tim dan menjaga tautan pengelolaan privat; memastikan izin data pemain.','Melengkapi roster, bukti bayar, identitas, foto/logo, dan revisi sesuai batas waktu serta status kelayakan.','Menghadiri technical meeting, memeriksa jadwal, mencetak kartu/DSP tim sendiri, menyusun DSP laga jika diizinkan.','Membawa pemain sesuai roster dan keputusan disiplin; salurkan keberatan melalui panitia, bukan perubahan skor.'],handoff:'Sampaikan jadwal, DSP dan keputusan kepada anggota tim; tautan pengelolaan hanya kepada official yang berwenang.'},
 public:{title:'Pengunjung',responsibilities:['Membaca informasi publik dan jadwal yang terbaru.','Menggunakan tautan resmi untuk pendaftaran dan menyimpan tanda terima privat jika mendaftar.','Tidak meminta atau menyebarkan identitas, tautan privat dan dokumen peserta lain.'],handoff:'Hubungi panitia untuk klarifikasi informasi acara.'}
};

const maintain=(id,title,roles,steps,record)=>({id,title,roles,steps,record});
export const MAINTENANCE=[
 maintain('M-01','Backup data dan aset digital',[A],[
 'Tetapkan jadwal backup sebelum event, sebelum upgrade, dan setelah event. Catat waktu WIB, cakupan, lokasi aman dan PIC.',
 'Cadangkan database Supabase sesuai fasilitas paket yang tersedia, file Storage (termasuk aset privat), source GitHub dan konfigurasi deployment secara terpisah. Pastikan cadangan mencakup kebutuhan pemulihan akun dan relasi data; jangan menganggap backup database mencakup file Storage.',
 'Simpan di lokasi terbatas dan terenkripsi; jangan memasukkan secret, password, token atau data pemain ke repository publik. Periksa integritas serta kemampuan membaca cadangan.'], 'Register backup dan hasil pengujian akses cadangan.'),
 maintain('M-02','Pemulihan dan uji cadangan',[A],[
 'Hentikan perubahan yang berisiko dan catat kondisi terakhir. Pilih cadangan yang diverifikasi dan tentukan potensi kehilangan transaksi baru.',
 'Pulihkan terlebih dahulu pada lingkungan staging terisolasi dengan akses terbatas. Uji identitas akun, relasi tim/event, Storage, kebijakan akses, pendaftaran dan dokumen.',
 'Minta persetujuan pengurus sebelum pemulihan produksi; rekonsiliasi transaksi setelah waktu backup, periksa data dan dokumentasikan hasil. Jangan menimpa produksi hanya untuk mencoba pemulihan.'], 'Berita acara pemulihan, hasil pengujian dan rekonsiliasi.'),
 maintain('M-03','Penanganan gangguan dan layanan pengguna',ALL,[
 'Catat waktu WIB, event, menu, tindakan, pesan kesalahan dan referensi tim/laga jika relevan. Jangan menyertakan password, tautan privat, token atau dokumen pribadi dalam laporan umum.',
 'Periksa koneksi dan pesan aplikasi; cek status data sebelum mengirim ulang. Jangan lakukan perubahan berulang jika hasil belum pasti. Untuk pertandingan gunakan catatan fisik yang disahkan wasit selama gangguan.',
 'Laporkan kepada panitia/Admin. Admin memeriksa status deployment, database dan log dengan akses berwenang. Setelah pulih, cocokkan catatan dengan data tersimpan sebelum melanjutkan.'], 'Register insiden, penanggung jawab, tindakan dan status penyelesaian.'),
 maintain('M-04','Pembaruan aplikasi dan pengujian regresi',[A],[
 'Simpan commit versi stabil dan cadangan database/Storage. Uji perubahan di staging dengan data fiktif; periksa hak peran, registrasi, revisi, drawing, pertandingan, cetak dan PWA.',
 'V2.1.1 hanya menyempurnakan panduan. Tidak perlu SQL baru jika V2.1.0 sudah terpasang. Jika masih V2.0, pasang migrasi 202612310010_v21_sync_rules.sql terlebih dahulu. Jangan ulang migrasi historis.',
 'Push source yang telah diuji ke main satu kali. Periksa deployment dan versi aplikasi, refresh PWA dan lakukan uji penerimaan tanpa mengubah data event asli.',
 'Jika perlu rollback, gunakan versi source yang kompatibel dengan skema aktif. Jangan rollback database tanpa rencana rekonsiliasi dan persetujuan.'], 'Catatan versi, commit, deployment dan hasil uji penerimaan.'),
 maintain('M-05','Pengamanan akun dan perlindungan data',[A,P,O,F],[
 'Gunakan akun petugas pribadi; official menyimpan tautan privat milik timnya. Beri akses berdasarkan penugasan dan cabut akses yang tidak diperlukan.',
 'Jaga dokumen pemain, foto individu dan bukti bayar hanya untuk pihak berwenang. Minta izin publikasi foto tim dan tetapkan retensi sesuai kebutuhan organisasi.',
 'Jika akun/tautan diduga bocor, laporkan segera. Admin meninjau sesi dan akses sesuai kemampuan layanan; rotasi credential server yang terpapar melalui proses aman dan uji kembali.'], 'Register akses, tindakan pembatasan dan tinjauan berkala.'),
 maintain('M-06','Serah terima kepengurusan dan kepemilikan',[A],[
 'Pengurus menetapkan pengganti, daftar aset, PIC serta tanggal serah terima. Inventaris repository GitHub, proyek Cloudflare, Supabase, domain, backup, event aktif dan dokumen resmi.',
 'Berikan akses individual kepada pengganti melalui prosedur kepemilikan resmi layanan; aktifkan pengamanan akun. Penambahan Admin Utama baru memerlukan proses admin Supabase yang berwenang; menu Manajemen pengguna hanya membuat panitia/operator.',
 'Uji pengganti dapat mengelola event, melihat laporan, mengelola akun dan melakukan backup. Baru setelah akses pengganti diverifikasi, cabut akses pengurus lama sesuai keputusan. Jangan berbagi password/secret dalam berita acara.'], 'Berita acara serah terima, daftar aset dan checklist akses teruji.'),
 maintain('M-07','Peninjauan SOP dan pengelolaan arsip',[A,P,O],[
 'Evaluasi setiap event: kendala, waktu proses, sengketa, perangkat, laporan dan tindak lanjut. Catat usulan perubahan regulasi/SOP.',
 'Pengurus menyetujui perubahan dan tanggal berlaku. Sinkronkan pedoman, alur kerja tiap peran, FAQ, checklist dan SOP dengan regulasi dan fitur. Pengembang memperbarui versi rilis, menjalankan manual:review setelah pemeriksaan dan manual:check sebelum build. Informasikan perubahan kepada petugas.',
 'Pisahkan referensi SOP dari bukti aktual. Simpan laporan yang disahkan dan dokumen dengan akses yang sesuai; periksa retensi dan pemusnahan data sesuai keputusan organisasi.'], 'Register perubahan SOP, evaluasi, keputusan dan arsip final.')
];
const checklist=(id,title,stage,roles,items)=>({id,title,stage,roles,items:items.map((item,i)=>({id:'i'+(i+1),text:typeof item==='string'?item:item.text,roles:typeof item==='string'?roles:item.roles}))});
export const CHECKLISTS=[
 checklist('CL-01','Kesiapan pembukaan event','Persiapan',[A,P],[
 'Regulasi, kategori, sistem gugur, batas pemain luar daerah dan kuota telah disetujui.',
 'Jadwal, venue, batas daftar/revisi WIB dan kontak panitia diperiksa.',
 'Instruksi pembayaran, biaya dan keputusan pembatalan/refund disiapkan.',
 {text:'Akun pribadi petugas, penugasan dan backup sebelum pembukaan diuji.',roles:[A]},
 'Poster, PDF tata tertib, tautan publik, pendaftaran HP dan tanda terima privat diuji dengan data fiktif.']),
 checklist('CL-02','Pendaftaran dan verifikasi','Pendaftaran',[A,P],[
 'Cek pendaftaran di event yang tepat, roster dan pendamping sesuai regulasi.',
 'Identitas, asal pemain, nomor punggung, foto serta indikasi pemain ganda telah diperiksa.',
 'Kelayakan dan alasan revisi/penolakan dicatat; official diberi informasi.',
 {text:'Pembayaran aktual dicocokkan dengan bukti, dan status lunas ditetapkan oleh Admin Utama.',roles:[A]},
 'Cek tim resmi dan daftar revisi yang belum selesai.']),
 checklist('CL-03','Pendaftaran mandiri official','Pendaftaran',[F,G],[
 'Event dan PDF tata tertib telah dibaca, batas waktu diperiksa.',
 'Nama tim, nomor WhatsApp resmi, pemain dan pendamping diisi benar.',
 'Foto, dokumen dan bukti pembayaran sesuai persyaratan serta izin anggota/wali.',
 'Pendaftaran berhasil; nomor penerimaan dan tautan privat disimpan.',
 'Status kelayakan dan pembayaran diperiksa; revisi sebelum batas waktu bila diperlukan.']),
 checklist('CL-04','Technical meeting, drawing dan jadwal','Penutupan daftar',[A,P],[
 'Pendaftaran/revisi ditutup dan minimal dua tim resmi siap.',
 'Daftar hadir, agenda, regulasi dan keputusan meeting diperiksa.',
 'Metode drawing disetujui dan berita acara disiapkan sebelum mengunci bagan.',
 'Jadwal/lapangan, durasi, jeda, waktu istirahat serta konflik diperiksa sebelum penerapan.',
 'Jadwal resmi disampaikan dan dokumen disahkan.']),
 checklist('CL-05','Cetak nametag dan dokumen','Persiapan laga',[A,P,F],[
 'Event dan tim resmi dipilih, izin akses dan kelengkapan foto diperiksa.',
 'Cakupan satu orang/satu tim atau seluruh tim (khusus petugas) sesuai kebutuhan.',
 'Ukuran kartu, skala cetak 100%, kertas, margin dan hasil contoh diperiksa.',
 'Jumlah kartu/kelompok cetak serta data DSP dicocokkan.',
 'Kartu dibagikan hanya kepada orang yang berhak; dokumen disahkan jika diperlukan.']),
 checklist('CL-06','Pra-laga dan operasional pertandingan','Hari pertandingan',[A,P,O],[
 'Jadwal, lapangan dan penugasan perangkat sesuai laga.',
 'DSP kedua tim dan identitas fisik hadir telah diverifikasi sesuai regulasi.',
 'Wasit/pengawas dan perangkat pencatatan serta cadangan fisik siap.',
 'Fase, gol, kartu, koreksi dan kejadian dicatat tepat pada laga.',
 'Hasil akhir/penalti disahkan berdasarkan keputusan wasit.',
 'Pemenang, bagan, statistik dan dokumen hasil diperiksa.']),
 checklist('CL-07','Kesiapan laga bagi official','Hari pertandingan',[F],[
 'Jadwal terbaru, lapangan dan kehadiran anggota tim dikonfirmasi.',
 'DSP starter/cadangan sesuai roster dan keputusan disiplin.',
 'Nametag dan dokumen milik tim siap untuk pemeriksaan petugas.',
 'Hasil yang disahkan diperiksa; keberatan disampaikan melalui panitia.']),
 checklist('CL-08','Penundaan atau pembatalan','Kondisi khusus',[A,P],[
 'Keputusan pengurus, alasan, tanggal dan status event diperiksa.',
 'Peserta diberi informasi dan jadwal lama diperjelas.',
 'Jika lanjut, jadwal baru dan kesiapan tim ditinjau.',
 {text:'Jika batal, pengembalian aktual dicocokkan dengan bukti dan dicatat Admin Utama.',roles:[A]},
 'Keputusan, komunikasi dan tindak lanjut disimpan.']),
 checklist('CL-09','Penutupan, laporan dan arsip','Penutupan event',[A,P,O],[
 'Seluruh hasil dan bagan telah diperiksa; insiden diselesaikan.',
 'Data statistik dan penghargaan diperiksa oleh pihak berwenang.',
 {text:'Penerimaan, sponsor, pengeluaran, refund dan saldo direkonsiliasi; LPJ disahkan.',roles:[A]},
 'Dokumen dan laporan operasional diperiksa, pengurus menerima evaluasi.',
 {text:'Arsip event serta backup data dan Storage diperiksa.',roles:[A]}]),
 checklist('CL-10','Backup, upgrade dan serah terima','Pemeliharaan',[A],[
 'Cadangan database, Storage, source dan konfigurasi terverifikasi.',
 'Uji pemulihan staging dan regresi tercatat.',
 'Commit dan deployment versi stabil diketahui.',
 'Akses pengurus pengganti diuji sebelum pencabutan akses lama.',
 'Register aset, insiden, arsip dan SOP diserahterimakan tanpa menyertakan secret.'])
];
export const REGISTERS=[
 {title:'Register pemeriksaan SOP',fields:['Event','Tanggal/WIB','Kode SOP / item','PIC','Referensi bukti','Status','Tindak lanjut','Pemeriksa/paraf']},
 {title:'Register insiden',fields:['Waktu WIB','Event/menu','Kendala','Dampak','PIC','Tindakan','Hasil/verifikasi']},
 {title:'Register backup dan serah terima',fields:['Tanggal WIB','Aset/cakupan','Versi/referensi aman','PIC','Verifikasi','Penerima/paraf','Catatan']}
];
const matchesQuery=(value,q)=>!String(q||'').trim()||JSON.stringify(value).toLocaleLowerCase('id').includes(String(q).trim().toLocaleLowerCase('id'));
export const visibleProcedures=(role,q='')=>PROCEDURES.filter(x=>x.roles.includes(role)&&matchesQuery(x,q));
export const visibleMaintenance=(role,q='')=>MAINTENANCE.filter(x=>x.roles.includes(role)&&matchesQuery(x,q));
export const visibleChecklists=(role,q='')=>CHECKLISTS.filter(x=>x.roles.includes(role)).map(x=>({...x,items:x.items.filter(i=>i.roles.includes(role))})).filter(x=>x.items.length&&matchesQuery(x,q));
export function createChecklistSession(){
 const checks=new Map();
 const key=(scope,id)=>JSON.stringify([scope,id]);
 return {
  checked(scope,list,item){return checks.get(key(scope,list.id))?.has(item)||false;},
  set(scope,list,item,value){if(!list.items.some(i=>i.id===item))return false;const k=key(scope,list.id),s=checks.get(k)||new Set();if(value)s.add(item);else s.delete(item);checks.set(k,s);return true;},
  count(scope,list){return list.items.filter(i=>this.checked(scope,list,i.id)).length;},
  reset(scope,list){checks.delete(key(scope,list.id));},
  clear(){checks.clear();}
 };
}
