# Nerede kaldık ve sıradaki adım

Son durum 4 Aralık 2026. Yerel MVP çalışıyor. **Fuji–Dispatch manuel gidiş-dönüşü tamamlandı.** 0,1 test USDC havuza yatırıldı ve tamamı Fuji'deki hazine cüzdanına döndü. [Test ağı makbuzları](TESTNET-RUN.md)

## Sıradaki adım

**Test ağı operatörünün işlem yürütmesini hazırla.** Hazine Account 1 ile `0x04D4CFc0cB1A73e0806c2c10347780A31992aD68` hesabını operatör olarak kaydetti. Sürüm 1, 0,1 test USDC anapara limiti, 0,01 test USDC asgari beklenen net avantaj ve 19,9 test USDC rezerv içerir. Politikanın bitişi 4 Aralık 2026 saat 18:05:28 Türkiye saati. Herhangi bir yürütmeden önce geçerlilik yeniden kontrol edilmeli. [Fuji politika makbuzu](https://testnet.snowtrace.io/tx/0x5e6a8fb909be9e5b8e65e799a53e60926c9666059afa89a065f4d71608f6aaea)

## Dağıtılmış sözleşmeler

| Ağ | Bileşen | Adres |
|---|---|---|
| Fuji 43113 | Kaynak kasa | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |
| Dispatch 779672 | Hedef kasa | 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce |
| Dispatch 779672 | Test ERC-4626 havuzu | 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374 |

Aynı adres farklı ağlarda farklı sözleşmelere aittir. Gerçek dağıtım makbuzları TESTNET-RUN.md içindedir. Test hazine hesabı 0xe5a5fD12e3f9360838A5FD36372499db5999C041 olarak sabittir.

## Kalan işler

1. Test ağı operatöründe imzalı yürütme yolunu hazırla. Hesabın önceki kontrolünde test AVAX ve DIS bakiyesi sıfır, hazine harcama izni sıfırdı.
2. Gerçek ekonomik otomasyon için getiri, çekilebilir likidite, gas dönüşüm kuru ve teslim süresi verilerini sağla. Test havuzu teknik doğrulama için kullanıldı.
3. Operatör senaryosunu çalıştırırken geçerli politika, gereken ağ ücretleri ve sınırlı token iznini kontrol et. Yeniden başlatma ve çift tahsis testi için zincir makbuzlarını kaydet.

## Kanıtın kapsamı

Yerelde manuel ve otomatik tahsis, iptal, eski veri, masraf, limit, süreç yeniden başlatma ve çift tahsisin engellenmesi çalıştı. Son genel koşumda 5 Node ve 10 Foundry testi geçti. A/B/C yerel Anvil üzerinde ayrıca çalıştırıldı. Yerel makbuzlar MVP-ACCEPTANCE.md içinde açıkça etiketlidir.

Test ağında havuz ve iki kasa dağıtıldı, karşılıklı eşleme ve manuel gidiş-dönüş doğrulandı. Kaynak nonce 1 ve açık anapara 0 olarak doğrulandı. Fuji blok 62090153'te politika sürümü 1 oluşturuldu. Test ağı operatörü salt okunur durum denetimidir.

## Başka bilgisayarda devam

Node 22.15.1, npm 10.9.2 ve Foundry 1.5.1 kullanın. npm ci ve npm test çalıştırın. npm run dev sonrasında ?testnet görünümünü açın. Salt okunur operatör denetimi için node --experimental-strip-types services/operator.ts --testnet çalıştırın.

.phase8/journal.json ve next.json yerel koşum dosyalarıdır ve Git'e dahil değildir. Yeni bilgisayarda eski journal olmadan phase8 komutuyla dağıtımları sıfırdan başlatmayın. Önce bu dosyadaki adreslerle zincir durumunu okuyup panel akışından devam edin. Derlenen artefact'lar forge build --root contracts ile üretilir.

## GitHub CI erişimi
İlk push sırasında GitHub OAuth oturumu workflow yetkisine sahip değildi. CI tanımı .github/workflows/ci.yml.disabled olarak saklanıyor. Yetki sağlanınca dosya ci.yml adına çevrilip commit/push yapılmalı. GitHub Actions henüz çalıştırılmadı.
