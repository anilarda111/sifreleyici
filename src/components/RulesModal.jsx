import React, { useState } from 'react';
import { X, BookOpen, ShieldAlert, Users, Sparkles } from 'lucide-react';

export default function RulesModal({ onClose }) {
  const [tab, setTab] = useState('quick');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={24} />
            <h2 style={{ fontSize: '1.45rem' }}>ŞİFRELEYİCİ — Kural Kitabı</h2>
          </div>
          <button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <button
            className={`btn btn-sm ${tab === 'quick' ? 'btn-yellow' : ''}`}
            onClick={() => setTab('quick')}
          >
            <Sparkles size={15} /> Hızlı Özet
          </button>
          <button
            className={`btn btn-sm ${tab === 'clues' ? 'btn-pink' : ''}`}
            onClick={() => setTab('clues')}
          >
            <ShieldAlert size={15} /> İpucu Kuralları
          </button>
          <button
            className={`btn btn-sm ${tab === 'modes' ? 'btn-mint' : ''}`}
            onClick={() => setTab('modes')}
          >
            <Users size={15} /> 3 Kişilik Mod & Beraberlik
          </button>
        </div>

        {tab === 'quick' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.94rem' }}>
            <div className="card card-compact" style={{ background: 'var(--violet-light)' }}>
              <strong>🎯 Temel İkilem:</strong> İpuçların kendi takımının 3 haneli gizli kodu çözmesi için
              <strong> yeterince açık</strong>, ama rakip takımın araya girip kodu çalmasını engelleyecek kadar
              <strong> belirsiz</strong> olmalıdır!
            </div>

            <div>
              <h3 style={{ marginBottom: 6 }}>🏆 Kazanma & Kaybetme</h3>
              <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <li>
                  <strong>KAZANMA (⚪ 2 Ele Geçirme Jetonu):</strong> Rakip takımın 3 haneli kodunu 2 kez doğru tahmin eden takım oyunu kazanır!
                </li>
                <li>
                  <strong>KAYBETME (⚫ 2 İletişim Hatası Jetonu):</strong> Kendi Şifreleyicisinin kodunu 2 kez yanlış tahmin eden takım oyunu kaybeder!
                </li>
              </ul>
            </div>

            <div>
              <h3 style={{ marginBottom: 6 }}>🔄 Bir Tur Nasıl Oynanır?</h3>
              <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li>
                  <strong>Gizli Anahtar Kelimeler:</strong> Her takımın oyun boyunca hiç değişmeyen 4 gizli kelimesi vardır (<code>1, 2, 3, 4</code>).
                </li>
                <li>
                  <strong>Şifreleyici İpuçları & 30sn Kum Saati:</strong> Her tur iki takımın Şifreleyicisi gizli 3 haneli kod çeker (örn. <code>4.1.3</code>) ve buna uygun 3 ipucu yazar. Biri bitirince diğeri için 30 saniyelik kum saati başlar!
                </li>
                <li>
                  <strong>Araya Girme & Çözme:</strong> Önce Beyaz Takım'ın ipuçları açılır. Rakip takım araya girmeye çalışır (<strong>1. tur hariç!</strong>), kendi takımı kodu çözer. Şifreleyici bu sırada tartışmaya <strong>katılamaz</strong>!
                </li>
                <li>
                  <strong>Kod Açıklanır & Notlar İşlenir:</strong> Gerçek kod açılır, jetonlar dağıtılır ve tüm ipuçları Not Kağıdının altındaki <code>1-2-3-4</code> sütunlarına otomatik eklenir. Sonra sıra Siyah Takım'ın ipuçlarına geçer!
                </li>
              </ol>
            </div>
          </div>
        )}

        {tab === 'clues' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.92rem' }}>
            <div className="card card-compact" style={{ background: 'var(--mint-light)' }}>
              <strong>✅ SERBEST:</strong> Tek kelime veya kısa cümle yazabilirsiniz. Kamusal olan her bilgiye (tarih, sinema, müzik, bilim, kültür vb.) atıfta bulunabilirsiniz.
            </div>
            <div className="card card-compact" style={{ background: 'var(--danger-light)' }}>
              <strong>🚫 KESİNLİKLE YASAK:</strong>
              <ul style={{ paddingLeft: 20, marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <li><strong>Yazım / Harf:</strong> ("Lanetli" için "L" demek yasak)</li>
                <li><strong>Harf Sayısı:</strong> ("Akrep" için "5 harf" demek yasak)</li>
                <li><strong>Ekrandaki Konum:</strong> (3. sıradaki kelime için "Üç Silahşörler" demek yasak)</li>
                <li><strong>Telaffuz / Kafiye:</strong> ("Yüz" için "Güz" demek yasak)</li>
                <li><strong>Özel Bilgiler:</strong> Sadece aranızdaki özel şakalar veya dün yemekte ne yediğiniz yasaktır.</li>
                <li><strong>Tekrar Yasağı:</strong> Aynı oyunda aynı ipucunu asla tekrar kullanamazsınız.</li>
                <li><strong>Kelime & Çeviri Yasağı:</strong> Gizli Anahtar Kelimelerinizi (veya başka dildeki çevirilerini) ipucu olarak kullanamazsınız.</li>
              </ul>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-soft)' }}>
              💡 <strong>Unutmayın:</strong> Şifreleyici olarak kendi takımınıza verdiğiniz her bilgi rakip takıma da eşit şekilde verilmelidir. İpuçları okunduktan sonra değiştirilemez.
            </p>
          </div>
        )}

        {tab === 'modes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.92rem' }}>
            <div className="card card-compact" style={{ background: 'var(--yellow-light)' }}>
              <h3 style={{ marginBottom: 6 }}>🎭 3 Kişilik Özel Mod (2 vs 1 Araya Giren)</h3>
              <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <li>2 kişilik bir takım, tek başına oynayan <strong>Araya Giren</strong> oyuncuya karşı yarışır.</li>
                <li>Araya Giren kod oluşturmaz; sadece 5 tur içinde <strong>2 Ele Geçirme Jetonu</strong> toplamaya çalışır.</li>
                <li>1. turda araya girme yoktur.</li>
                <li>Takım kendi kodunu <strong>yanlış tahmin ederse</strong> İletişim Hatası yerine <strong>Araya Giren +1 Ele Geçirme Jetonu</strong> kazanır!</li>
                <li>5. tur sonunda Araya Giren 2 jetona ulaşamazsa 2 kişilik takım kazanır.</li>
              </ul>
            </div>

            <div className="card card-compact" style={{ background: 'var(--sky-light)' }}>
              <h3 style={{ marginBottom: 6 }}>⚖️ Beraberlik Bozma (Standart Mod)</h3>
              <p style={{ marginBottom: 6 }}>
                Her iki takım aynı turda 2. kazanma/kaybetme jetonuna ulaşırsa, bir takım hem 2 Ele Geçirme hem 2 Hata alırsa veya 8. tur sonunda kimse kazanamazsa:
              </p>
              <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <li><strong>Puan Hesabı:</strong> Her Ele Geçirme <strong>+1 puan</strong>, her İletişim Hatası <strong>-1 puan</strong>. Yüksek puan kazanır.</li>
                <li><strong>Kelime Tahmini:</strong> Puanlar hâlâ eşitse, her takım rakibin 4 gizli Anahtar Kelimesini tahmin eder. En çok doğru bilen kazanır!</li>
                <li><strong>Ortak Zafer:</strong> Hâlâ eşitlik varsa iki takım zaferi paylaşır!</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
