# Nerede kaldık ve sıradaki adım

Son durum 4 Aralık 2026. Yerel MVP çalışıyor. **Fuji–Dispatch manuel gidiş-dönüşü tamamlandı.** 0,1 test USDC havuza yatırıldı ve tamamı Fuji'deki hazine cüzdanına döndü. [Test ağı makbuzları](TESTNET-RUN.md)

## Sıradaki adım

**Teknik operatör gidiş-dönüşü tamamlandı.** Politika sürümü 1 altında Account 2 MetaMask ile 0,1 test USDC tahsis etti. Hazine havuza yatırdı ve fonu geri çekti. Hazine bakiyesi 20 test USDC ve açık anapara sıfır. Politikanın bitişi 4 Aralık 2026 saat 18:05:28 Türkiye saati. [Kabul ve makbuzlar](MVP-ACCEPTANCE.md)

## Dağıtılmış sözleşmeler

| Ağ | Bileşen | Adres |
|---|---|---|
| Fuji 43113 | Kaynak kasa | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |
| Dispatch 779672 | Hedef kasa | 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce |
| Dispatch 779672 | Test ERC-4626 havuzu | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |

Aynı adres farklı ağlarda farklı sözleşmelere aittir. Gerçek dağıtım makbuzları TESTNET-RUN.md içindedir. Test hazine hesabı 0xe5a5fD12e3f9360838A5FD36372499db5999C041 olarak sabittir.

## Kalan işler

1. Gerçek ekonomik otomasyon için getiri, çekilebilir likidite, gas dönüşüm kuru ve teslim süresi verilerini sağla. Test havuzu teknik doğrulama için kullanıldı.
2. Yetkili operatörün sürekli çalışan imzalayıcısını bağla. Mevcut teknik komut, cüzdanda insan imzası için istek oluşturur.
3. Süreç kesintisinde hedefe teslim edilen pozisyonu otomatik işleme ve iptal doğrulamasını test ağı kabulüne ekle. Kullanılmış teklifin yeniden hazırlanmadığı zincirde doğrulandı.

## Kanıtın kapsamı

Yerelde manuel ve otomatik tahsis, iptal, eski veri, masraf, limit, süreç yeniden başlatma ve çift tahsisin engellenmesi çalıştı. Son genel koşumda 5 Node ve 10 Foundry testi geçti. A/B/C yerel Anvil üzerinde ayrıca çalıştırıldı. Yerel makbuzlar MVP-ACCEPTANCE.md içinde açıkça etiketlidir.

Test ağında manuel ve cüzdanla imzalanan teknik operatör gidiş-dönüşleri doğrulandı. Fuji blok 62090153'te politika sürümü 1 oluşturuldu. Kullanılmış teklif, limit aşımı ve eski veri Fuji üzerinde imzasız çağrıda reddedildi.

## Başka bilgisayarda devam

Node 22.15.1, npm 10.9.2 ve Foundry 1.5.1 kullanın. npm ci ve npm test çalıştırın. npm run dev sonrasında ?testnet görünümünü açın. Salt okunur operatör denetimi için node --experimental-strip-types services/operator.ts --testnet çalıştırın.

.phase8/journal.json ve next.json yerel koşum dosyalarıdır ve Git'e dahil değildir. Yeni bilgisayarda eski journal olmadan phase8 komutuyla dağıtımları sıfırdan başlatmayın. Önce bu dosyadaki adreslerle zincir durumunu okuyup panel akışından devam edin. Derlenen artefact'lar forge build --root contracts ile üretilir.

## GitHub CI erişimi
İlk push sırasında GitHub OAuth oturumu workflow yetkisine sahip değildi. CI tanımı .github/workflows/ci.yml.disabled olarak saklanıyor. Yetki sağlanınca dosya ci.yml adına çevrilip commit/push yapılmalı. GitHub Actions henüz çalıştırılmadı.
