# Nerede kaldık ve sıradaki adım

Son durum 4 Aralık 2026. Yerel MVP çalışıyor. Gerçek Fuji–Dispatch gidiş-dönüşü henüz tamamlanmadı.

## Önceki son mesajdaki kritik adım

**Dispatch üzerinde “Hedef kasayı Fuji kasasına bağla” işlemi imzalanmalı.** Son salt okunur kontrolde Dispatch kasasının peer değeri sıfırdı. Fuji kasası Dispatch eşini tanıyor. Henüz USDC taşınmadı.

Paneli başlatıp ?testnet görünümünü açın. Hazine cüzdanını bağlayın, teknik test transferini seçin ve sonraki işlemi inceleyin. Beklenen ağ Dispatch Testnet (779672), çağrılacak kasa 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce, bind çağrısına verilecek Fuji eş adresi 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374. Gönderim tutarı sıfırdır; gas DIS ile ödenir. İmzadan önce peer() yeniden okunmalıdır. Eşleme zaten tamamlandıysa tekrar çağırmayın.

## Dağıtılmış sözleşmeler

| Ağ | Bileşen | Adres |
|---|---|---|
| Fuji 43113 | Kaynak kasa | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |
| Dispatch 779672 | Hedef kasa | 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce |
| Dispatch 779672 | Test ERC-4626 havuzu | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |

Aynı adres farklı ağlarda farklı sözleşmelere aittir. Gerçek dağıtım makbuzları TESTNET-RUN.md içindedir. Test hazine hesabı 0xe5a5fD12e3f9360838A5FD36372499db5999C041 olarak sabittir.

## Kalan işler

1. Dispatch eşlemesini doğrula. Fuji USDC iznini tam 0,1 test USDC ile sınırla. Gidişi bir kez başlat.
2. Dispatch'te ICM komutu ve ICTT token teslimini aynı pozisyon kimliğiyle doğrula. Teslim gecikirse yeniden gidiş başlatmadan mesaj ve fallback kayıtlarını incele.
3. Havuza yatır, payları bozdur, Fuji'ye dön ve hazine cüzdanına çek. Her iki zincirin işlem hash'leri, blok zamanları ve bakiye farklarını TESTNET-RUN.md içine ekle. AVAX ve DIS gas harcamalarını ayrı tut.
4. İlk gerçek yatırım teyidini Fuji'ye ulaştır. Operatör hesabı ve sınırlı politika yetkisini hazine imzasıyla tanımla.
5. Gerçek getiri, çekilebilir likidite, gas dönüşüm kuru ve teslim süresi verilerini sağla. Test havuzundaki sponsor katkısı piyasa getirisi değildir. Ekonomik otomasyon bu veriler sağlanana kadar açık kabuldür.
6. Test ağında operatör imzalayıcısını bağla, A/B/C ve yeniden başlatma senaryolarını gerçek işlem kanıtlarıyla tekrarla.

## Kanıtın kapsamı

Yerelde manuel ve otomatik tahsis, iptal, eski veri, masraf, limit, süreç yeniden başlatma ve çift tahsisin engellenmesi çalıştı. Son genel koşumda 5 Node ve 10 Foundry testi geçti. A/B/C yerel Anvil üzerinde ayrıca çalıştırıldı. Yerel makbuzlar MVP-ACCEPTANCE.md içinde açıkça etiketlidir.

Test ağında havuz ve iki kasa dağıtıldı, Fuji eşlemesi doğrulandı. Son kontrol Fuji 62085320 ve Dispatch 34960 bloklarında yapıldı; kaynak nonce 0, politika sürümü 0 ve açık anapara 0. Test ağı operatörü şu anda salt okunur durum denetimidir. İki ağda uçtan uca yatırım ve dönüş kabulü açık kalır.

## Başka bilgisayarda devam

Node 22.15.1, npm 10.9.2 ve Foundry 1.5.1 kullanın. npm ci ve npm test çalıştırın. npm run dev sonrasında ?testnet görünümünü açın. Salt okunur operatör denetimi için node --experimental-strip-types services/operator.mjs --testnet çalıştırın.

.phase8/journal.json ve next.json yerel koşum dosyalarıdır ve Git'e dahil değildir. Yeni bilgisayarda eski journal olmadan phase8 komutuyla dağıtımları sıfırdan başlatmayın. Önce bu dosyadaki adreslerle zincir durumunu okuyup panel akışından devam edin. Derlenen artefact'lar forge build --root contracts ile üretilir.

## GitHub CI erişimi
İlk push sırasında GitHub OAuth oturumu workflow yetkisine sahip değildi. CI tanımı .github/workflows/ci.yml.disabled olarak saklanıyor. Yetki sağlanınca dosya ci.yml adına çevrilip commit/push yapılmalı. GitHub Actions henüz çalıştırılmadı.
