# MVP kabulü · 3 Aralık 2026

## Yerel sonuç

Anvil 31337 üzerinde iki mantıksal ağ, altı ondalıklı Dollar fixture, ERC-4626 havuzu ve iki bağımsız teslimat kuyruğu türü kullanıldı. Üretim derlemesi, 5 Node testi ve 10 Foundry testi geçti. Bunlara ek olarak operator tick fonksiyonunu ve gerçek yerel işlemleri kullanan A/B/C kabul koşumu çalıştırıldı.

| Senaryo | Gözlenen sonuç | Yerel işlem kanıtı |
|---|---|---|
| A · Manuel | 100 TEST yatırıldı, geri çağrıldı ve 1.000 TEST başlangıç cüzdan bakiyesi yeniden görüldü | Gönderim `0xfc33089549915eecdd60c7d1fdf37a9e3088cadac2d1e0ecca5439c58bc04317`, havuz `0x5300bb6ee56800137523ccbb1a7944d5ac5886aa8e69266213eccd8c56e8db62`, dönüş `0xa280e29af13416b2fbd282bf7fc528ca372948ea753aad595ab69849678f543f`, çekim `0x286d39770ab28c2c39bdf4f84a81a8509c49e0b1097c5b25e1ed5228de392fc3` |
| B · Operatör | Manuel yatırım teyidi sonrası sürüm 1 açıldı. 150 TEST limit içinde 100 TEST havuza yatırıldı. Edge panelinde politika 1 ve beklenen net 0,617519 TEST görüldü | Politika `0x405e36a7977f6edb343299f85d684c6d2e3214e0a8734ab9d93de7578472f7b2`, gönderim `0x94295f1b2f6eba38fd1b0c6667513140bec6e183bc4ad56850490073bbf4d163`, havuz `0xc4a8ccdb2d745684efc7cee383fd1f476d4808f588c9b029e41a5b50ac226ffc` |
| C · Engelleme | B öncesinde her bacakta 10 TEST maliyet ve ayrı denemede 600 saniyelik eski veri gönderimi engelledi. B sonrasında ikinci 100 TEST kalan 50 TEST limiti aştı. Automated olay sayısı bir kaldı. | Aynı ilkeden yeni transfer çıkmadı. İptal `0x916827c23a551c3782ff1b178f09ec7a131dec4eb7b1cd3d2a9c06c7385bfe74` |

## Politika ve güven

Politika kaynak kasasına aittir. Kaynak ağ işlem zinciriyle, hedef ağ sabit otherChain ile, token sabit config.token ile bağlıdır. Bir kez bağlanan uzak kasa yalnızca kendi sabit havuzuna yatırım yapar. İlk başarılı havuz yatırımını kimliği doğrulanan ICM onayı bildirir; confirmedPool bu havuzu kaydeder. Hazine her politika değişikliğini imzalar. Operatör kendi limitini artıramaz, alıcı seçemez veya withdraw çağıramaz.

Limit muhasebesi anaparadır. Manuel ve otomatik tahsisler gönderim işleminde eklenir. Kazanç veya zarar açık anaparayı değiştirmez. Kaynakta doğrulanmış teslimat orijinal anaparayı bir defa düşürür. İptal yeni otomatik gönderimleri durdurur; yoldaki pozisyonlar olay geçmişinde kalır ve önceden gönderilmiş komutlar tamamlanabilir. Manuel kullanım devam eder.

Sözleşme sürümü, operatörü, limiti, kalan rezervi, yetkinin ve teklifin vadesini, teklifin tekrarını ve bildirilen net tutarın eşiği geçmesini kontrol eder. Bildirilen gözlemin en çok 300 saniyelik olması aranır. Gerçek piyasa oranı, veri zamanının doğruluğu ve ücret tahmini operatör/veri kaynağına bağlıdır. Yerel operatör kararı Faz 3 motorundan alır, olayları yeniden okuyarak önceki gönderim ve hedefteki yatırımı bulur. Fixture sürüm başına tek bir 30 günlük fırsat sunar. Uzun geçmişlerde olayları blok aralıklarında indeksleme ve gerçek veri sağlayıcısı pilot için açık işlerdir.

## Avalanche test ağı

Faz 4 salt okunur kontrolünde Fuji 62039568 ve Dispatch 34953 bloklarında messenger kodu görüldü. Faz 6 işlemleri yalnızca Anvil üzerindedir. Doğrulanmış ICTT çifti, fonlanan relayer ve iki ağdaki dağıtımlar üzerinden gidiş-dönüş işlem kanıtı hâlâ bekleniyor. Yerel MVP kabul edildi; Fuji–Dispatch ürün kabulü açık. Ayrıntılar PHASE4.md içindedir.

## Faz 10 · Demo öncesi son kontrol (4 Aralık 2026)

Son koşum için npm test sonucu 5 Node + 10 Foundry testi ve başarılı üretim derlemesidir. Yerel testler ayrı bir Anvil örneğinde yürütüldü. Aşağıdaki hash'ler yalnızca bu yerel koşumun makbuzlarıdır.

| Senaryo | Kabul kanıtı |
|---|---|
| A · Yerel manuel | 100 TEST hazine imzasıyla gönderildi, havuza yatırıldı ve 100 TEST geri çekildi. Son cüzdan 1000 TEST. Gönderim `0xfc33089549915eecdd60c7d1fdf37a9e3088cadac2d1e0ecca5439c58bc04317`; çekim `0x286d39770ab28c2c39bdf4f84a81a8509c49e0b1097c5b25e1ed5228de392fc3`. |
| B · Yerel otomasyon fixture | Manuel alındıdan sonra sürüm 1 ve 150 TEST limit. Otomatik 100 TEST gönderimi `0x15dc935624d80ef641cf17100294c16dc10dfeae2e44c40244df247d7ca7a826`; havuz `0x47eb23e194d95d03419a62d27c1f10074baa5be666875dee125909b021e74f3c`. Automated olayı hem pozisyonu hem sürümü taşıyor. Yerel panelin sürüm gösterimi Faz 6 kabulünde Edge ile doğrulandı. |
| C · Yerel engelleme | 600 saniyelik eski veri ve bacak başına 10 TEST maliyetle gönderim sayısı sıfır. Başarılı B sonrasında kalan 50 TEST ikinci 100 TEST kararını engelledi. Servisin döndürdüğü neden yerel panelde operatör durum alanından okunur. |
| Yeniden başlatma ve iptal | Kaynakta durum Outbound iken ilk operatör süreci sonlandı. Yeni Node süreci aynı id ve sürüm 1'i olaylardan buldu, hedef yatırımı tamamladı. İptal sonrası yeniden başlatılan süreç kapalı durumunu bildirdi. Sonda tam olarak bir Automated olayı, sıfır açık anapara ve cüzdanda 1000 TEST. İptal `0xa41d68df52c82808ab0d9f1d412ee09b93d5f48284f9fbf7b2ac90c1b23e35e1`; hazine çekimi `0xa044f29407de9b956026c5daf8d2de29cec4610f0c25a5ee71ebaa7805587dee`. |

**Gerçek test ağı.** Manuel A senaryosu 4 Aralık 2026'da tamamlandı. 0,1 test USDC Fuji'den Dispatch havuzuna yatırıldı ve tamamı Fuji'deki hazine cüzdanına çekildi. Son cüzdan bakiyesi 20 test USDC, açık anapara sıfır. [İki ağdaki makbuzlar ve ücretler](TESTNET-RUN.md)

**B için politika kaydı.** Manuel yatırımın ICM teyidi Fuji'de işlendi. Hazine, blok 62090153'te operatör politikasının 1. sürümünü oluşturdu. İmza saat 14:16:37 UTC'de onaylandı ve 0,0000000000260376 test AVAX gas harcadı. Politika 0,1 test USDC toplam limit, 0,01 test USDC asgari net avantaj ve 19,9 test USDC rezerv ile 15:05:28 UTC'ye kadar geçerli. [Fuji politika makbuzu](https://testnet.snowtrace.io/tx/0x5e6a8fb909be9e5b8e65e799a53e60926c9666059afa89a065f4d71608f6aaea)

**B teknik test ağı tahsisi ve geri dönüş tamamlandı.** Account 2, politika sürümü 1 kapsamında MetaMask ile 0,1 test USDC gönderdi. Fuji blok 62090746, 14:30:49 UTC ve gas 0,00000000008140992 test AVAX. 0,025 test USDC net avantaj bir test varsayımıdır. Hazine Dispatch havuzuna yatırmayı, geri dönüşü ve Fuji çekimini imzaladı. 0,1 test USDC'nin tamamı döndü, hazine bakiyesi 20 test USDC ve açık anapara sıfır oldu. [Fuji tahsisi](https://testnet.snowtrace.io/tx/0x09f4222cf7908cb9f495457a38dd42c8340b4ae89143ae0207e66d1f29d327fb) · [Dispatch havuz girişi](https://subnets-test.avax.network/dispatch/tx/0x60741a3da5d25fe0d1051b0625c88c619e66fe007048910f96fbb03dcd86774c) · [Dispatch çıkışı](https://subnets-test.avax.network/dispatch/tx/0xf1fa1dd7531b7038f3402364c0fb8263de207784700c8cb420487d84e63ea11e) · [Fuji hazine çekimi](https://testnet.snowtrace.io/tx/0x5fcd6af5eb72e12a9c04dcc659162211a78c6684247542720861902dbb66e1fc)

**C test ağı simülasyonu.** Aynı teklif kimliği taze zaman bilgisiyle tekrar çağrıldığında `quote`, limitten bir alt birim fazla tutar `principal limit` ve 301 saniyelik veri `stale` gerekçesiyle geri döndü. Bu kontroller salt okunur RPC simülasyonudur. Pahalı rota, iptal ve kesintiden sonra otomatik havuz yatırımı için yerel kabul kanıtları geçerlidir.

**Açık kabul.** Doğrulanmış ekonomik veriyle karar verme ve sürekli çalışan test ağı operatörünün insan imzası olmadan yürütmesi açık. Testnet teknik denemesinde imzaları kullanıcı verdi.

## Faz 13 · Kabul durumu (4 Aralık 2026)

Bu tablo ilk ön kontrolün kaydıdır. Son test ağı koşumunun sonuçları aşağıdaki kabul tablosundadır.

| Senaryo | Kanıt ve sonuç |
|---|---|
| A · Fuji ve Dispatch işlem makbuzları | Faz 8'in manuel 0,1 test USDC turu tekrar okundu. Aynı pozisyon Dispatch'te yatırıldı ve bozduruldu. Fuji'deki hazine bakiyesi tur öncesi 20, gönderim sonrası 19,9, çekim sonrası 20 test USDC. Açık anapara 0. [Makbuzlar ve ayrı ağ ücretleri](TESTNET-RUN.md#faz-13--makbuzların-yeniden-doğrulanması) |
| B · Yerel teknik fixture | Şifreli operatör tek tahsis yayınladı. Makbuz beklerken ve kaynak makbuzu çıktıktan sonra hedef teslimatı duraklatılmışken ayrı süreçlerde aynı hash ve pozisyon takip edildi. Tek hedef yatırım gerçekleşti. İptal sonrası hazine 0,1 TEST geri aldı, açık anapara 0 oldu. |
| B · Sürekli operatör, Fuji ve Dispatch | **Açık.** Kayıtlı operatör için keystore erişimi ve Dispatch gas yok. Fuji politikası süresi dolmuş ve hazine izni 0. Önceki Account 2 MetaMask turunun makbuzları Faz 10'daki teknik gösterime aittir. |
| C · Yerel teknik fixture | Eski veri, yüksek ücret, açık anapara limiti ve politika iptali ayrı ayrı engellendi. Her kontrolde operatör nonce'u, `Automated` olay sayısı ve açık anapara aynı kaldı. İptal sonrası eski pozisyon izlenip hazineye çekildi. |
| C · Salt okunur test ağı | Fuji blok 62104754'te mevcut süresi dolmuş sürüm `stale`, farklı sürüm `policy` döndürdü. Yeni politika iptali ve açık bir pozisyonla eşzamanlı çekim test ağında açık. [RPC ayrıntıları](TESTNET-RUN.md#faz-13--makbuzların-yeniden-doğrulanması) |
| Ekonomik otomasyon | **Açık.** Güncel, doğrulanmış bağımsız getiri ve test varlığı maliyet kurları eksik. Salt okunur operatör `veri yetersiz` döndürdü. |

### B ve C · Yerel işlem kanıtları

Zincir kimliği `31337`. Fuji ve Dispatch rolleri ayrı kasalarla tek Anvil üzerinde sınandı. Teknik teklif sürüm 2, 0,1 TEST tutar, 0,2 TEST toplam limit ve varsayımsal getiri ile oluşturuldu. Operatör `0x873c798fB6d945EF397046b48b883Ec693433213`, hazine `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`. Pozisyon `0x7d47a430feb449c615b4060dc805c038bce5f1e162eaac2d9f2a436eaf6ff0f2`. Teklif `0xf1330bb6848ca1b31af31861e8e6b37c7dc60e1f3e983ff0182fdf6a1d2b3fcb`.

| Yerel rol ve adım | Blok | Makbuz | Gönderen | Yerel gas (wei) |
|---|---:|---|---|---:|
| Kaynak tahsisi | 21 | `0xfcf751e41ce8ee1feb29113bcfcf6e874780062b3aa6e3e129d034205b5b6e3c` | Operatör | 537956446746950 |
| Hedef yatırımı | 24 | `0x1eb85790baf251815cc19238109a7463bc10fa48b5eeef7e20aa8482521447ae` | Operatör | 125520343945755 |
| Kaynak iptali | 25 | `0xb18b8331fdc8caaeff75a351d06d4956aac3719f0531884582fee2b4fa534b92` | Hazine | 1980003665930 |
| Hedef çıkışı | 29 | `0x6cbca03deb258015141de0e9c21ecdc0519942762b0a79a74f5753f2e7ebef72` | Hazine | 6581311398690 |
| Kaynak çekimi | 31 | `0xd46bfb6b7c2e3133c4f210fd899bd85a84d08100051606829fe84c9ed42497f6` | Hazine | 820985395776 |

Blok 21'de kaynak `Outbound`, hedef `Available` (henüz teslimat yok) durumunda süreç yeniden başlatıldı. Tahsis hash'i değişmedi. Teslimat açılınca hedefte pozisyona ait bir `Invested` olayı ve kaynakta bir `Automated` olayı görüldü. Açık anapara manuel ve otomatik pozisyonlarla 0,2 TEST oldu, dönüşlerle 0,1 TEST ve ardından 0 TEST'e düştü. Her pozisyondan 0,1 TEST döndü. Hazine başlangıç ve bitiş bakiyesi 1000 TEST. Yerel gas değerleri AVAX veya DIS harcaması olarak sayılmadı.

| C · Yerel kontrol | Blok | Operatör nonce'u | `Automated` sayısı | Gerekçe |
|---|---:|---|---|---|
| Limit | 19 | 0 → 0 | 0 → 0 | 0,1 TEST manuel anapara açıkken ek 0,1 TEST, sürüm 1 limitini aşar. |
| Eski veri | 20 | 0 → 0 | 0 → 0 | 301 saniyelik gözlem teknik teklifin güncellik sınırını aşar. |
| Yüksek ücret | 20 | 0 → 0 | 0 → 0 | Her maliyet kalemi için 0,1 TEST varsayımı, net avantajı sıfırın altına indirir. |
| İptal | 25 | 2 → 2 | 1 → 1 | Sürüm 3'te etkin yetki yok. Sürüm 2'nin açık pozisyonu aynı kimlikle izlenip geri çekildi. |

`npm test` üretim derlemesi, 8 Node testi ve 10 Foundry testi ile geçti. `npm run test:route-operator` ile eşdeğer Node komutu, teslimat duraklatma dosyası etkin Anvil fixture'ında geçti. [Yeniden çalıştırma](../README.md#hackathon--üç-dakikalık-türkçe-demo)

### Sürekli operatörün test ağı koşumu sonrası kabul

| Kontrol | Durum | Kanıt |
|---|---|---|
| A · Manuel test ağı | Geçti | Mevcut makbuzlar ve tarihsel 20 → 19,9 → 20 test USDC yeniden okundu. |
| B · Yerel yeniden başlatma | Geçti | Anvil `31337`, kaynak blok 21, işlem `0xd17c43aae03c4486ff633c39ce7498bee076e1c327bbe63da6d2a19445db1e56`. Operatör `0x33653A459391eF5Bc5Bd1d7cEB35Be5AbD60F441`. Hedef blok 24'te tek yatırım, açık anapara sonunda sıfır. |
| B · Sürekli operatör test ağı | Teknik tur geçti | Politika 2 ile şifreli operatör Fuji'de bir tahsis ve Dispatch'te bir yatırım imzaladı. Yeni süreç aynı pozisyonu buldu. 0,1 test USDC Fuji'deki hazineye döndü, açık anapara ve hedef payları 0. |
| B · Teslimattan önce yeni sürecin pozisyonu okuması | Test ağında açık | Kaynak makbuzu alındığında hedef henüz boştu. Yeni sürecin ilk okumasında hedef teslimatı tamamlanmıştı. Teslimat öncesi okuma Anvil'de doğrulandı. |
| C · Yerel engeller ve salt okunur CLI | Geçti | Anvil blokları 19, 20 ve 25'te dört engel doğrulandı. Uygun, eski ve pahalı `--inspect-fixture` girdileri ek olarak sınandı. Uygun teklif incelemesinde nonce, `Automated` olay sayısı ve journal değişmedi. |
| C · Test ağı son kontrolleri | Geçti | Etkin politika 2 ile eski ve pahalı teknik girdiler salt okunur servis yolunda reddedildi. Fuji `eth_call` limit aşımını, servis kullanılmış teklifi reddetti. Hazine pozisyon açıkken blok 62106067'de politikayı iptal etti. `eth_call` sonrasında `policy` döndü ve operatör nonce'u değişmedi. Eski pozisyon izlendi, çıkış ve hazine çekimi gerçek makbuzlarla doğrulandı. |
| Ekonomik otomasyon | Açık | `route:economics` gözlemi `veri yetersiz`, `calls: null` döndürdü. |

`npm test` üretim derlemesi, 8 Node ve 10 Foundry testi ile geçti. `npm run test:route-operator` duraklatılabilir Anvil fixture'ıyla geçti. [Canlı teknik turun makbuzları ve ayrı gas giderleri](TESTNET-RUN.md#bc--hazine-çekimi-ve-mutabakat)

### Ekonomik karşılaştırma kabulü

`npm test` üretim derlemesi, **11 Node ve 10 Foundry testi** ile geçti. Üç seçenekli motorun deterministik çıktısı, eksik kur, eski rezerv, masraflı Aave, Aave’yi geçemeyen ve geçen hedef ile geciken dönüş yerelde doğrulandı. `route:economics` canlı salt okunur çıktısında cüzdanın neti 0, Aave ve Dispatch netleri `null`, `calls: null`. Anvil ve gerçek Fuji’de Aave izin, yatırma ve çekim tamamlandı. Gerçek turda hazine bakiyesi 20 → 19,9 → 20 test USDC, aToken ve harcama izni sonunda 0. Ekonomik operatör tahsisi açık. [Fuji Aave makbuzları](TESTNET-RUN.md#aave-v3-fuji--hazine-yatırma-ve-çekme-testi) · [Ölçümler ve karşılaştırma](ROUTE.md#üç-seçenekli-karşılaştırma-ve-gas-kanıtı)

## Hackathon kapanışı · 5 Aralık 2026

| Kanıt türü | Kontrol | Sonuç |
|---|---|---|
| Yerel otomatik testler | `npm test` | Üretim derlemesi, 15 Node ve 10 Foundry testi geçti. Ek testler gas dönüşümünün yukarı yuvarlanmasını, süresi dolan girdilerin reddini ve brüt sıralamayı doğruladı. |
| Salt okunur ana ağ | Chrome 1366 px ve 390 px, 1.000 USDT, 7 ve 30 gün | İki havuzda otomatik masraf ve net sıralama göründü. Her iki ekranda vade net sonucu değiştirdi. BENQI masrafı 10 USDT girilince Aave öne geçti. Altı makbuz bağlantısı listelendi. |
| Yerel karar demoları | `npm run demo:hackathon` | Avantajlı, pahalı ve eksik veri senaryoları beklenen üç kararı üretti. Üçünde de işlem çağrısı boş. |
| Yerel Anvil | `npm run test:route-operator`, teslimatı duraklatan fixture | Kaynak aşaması 1, hedef 0 iken yeni süreç aynı hash'i buldu. Bir tahsis. Çekim sonunda açık anapara 0. Yerel hash `0xad37fe330c25b8182df24de107a9b6ff1a52724fb21929bd12cb9ba4099e7ce0`. |
| Geçmiş gerçek test ağı | Fuji blok 62105739 ve Dispatch blok 34977 | Sürekli operatör teknik tahsisi ve yatırımı zincirde tamamlandı. Teslimat sonrası aynı pozisyon toparlandı ve fon hazineye döndü. |
| Açık test ağı kabulü | Teslimat öncesi operatör yeniden başlatması | Anvil'de doğrulandı. Test ağında kontrollü teslimat penceresi bekleniyor. |
| Açık ekonomik kabul | Dispatch'te bağımsız havuz | Sarılı test USDC için piyasa getirisi ve çekilebilir likiditesi doğrulanmış havuz bekleniyor. Salt okunur C-Chain USDT karşılaştırması demoda ayrıca gösteriliyor. |

[Gas kaynakları](POOLS.md#işlem-masrafı) · [Test ağı makbuzları ve bakiye mutabakatı](TESTNET-RUN.md#bc--hazine-çekimi-ve-mutabakat)

Kapanış kontrolünde Fuji tahsis makbuzu RPC üzerinden tekrar okundu. Dispatch RPC, hedef yatırım makbuzunun tekrar okumasına HTTP 429 döndürdü. Demo, önceki koşumda kayda alınan hedef makbuzunu kullanır.

Takip kontrolünde 16 Node ve 10 Foundry testi geçti. RPC kesinti sınaması, Dispatch HTTP 429 verdiğinde Fuji gas gözleminin korunduğunu ve ekonomik çağrı çıkmadığını doğruladı. Ardından canlı RPC üzerinden her iki ağın geçmiş makbuzları tekrar okundu. İki sorguda da Dispatch başı 34978 kaldı. Yerel kabul tekrarında kaynak aşaması 1 ve hedef 0 iken yeniden başlatılan operatör aynı `0xf513673929804eb078693abe712891aee42ae8f9acc2651e8206121177f0e7c0` işlemini buldu. Bir tahsis oluştu ve açık anapara 0’a döndü. [Canlı rota ölçümleri](ROUTE.md#ekonomik-rota-yeniden-kontrolü--5-aralık-2026)

### Eski blok koruması ve bağımlılık güncellemeleri

- Temiz `npm ci`, 16 Node ve 10 Foundry testi ile tam `npm audit` geçti. Denetim sıfır bilinen açık raporladı. Ethers 6.17.0, viem 2.58.10, Vite 6.4.6 ve ortak `ws` 8.23.1 kullanıldı. Ethers için `ws` sürümü uyumlu düzeltmeye sabitlendi. [WebSocket güvenlik duyurusu](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
- Yerel Anvil provasına 600 saniye eski hedef blok eklendi. Operatör sıfır nonce ve sıfır tahsisle yeni isteği durdurdu. Teslimat beklerken yeniden başlatılan süreç aynı `0xbd6e16b5d2d3733ddf4a1f1db9271587f6f0c77280ea761b01fc199fccc72b39` işlemini kaynak 1, hedef 0 durumunda izledi. Sonuç bir tahsis ve 0 açık anapara.
- Canlı test ağında salt okunur politika 3 incelemesi Fuji 62111326 / Dispatch 34978 ile eski hedef blok engelini bildirdi. Politika 2 kaydından Fuji 62111328’de önceki `0x66576753645575a0c7b5907200c2ea63de0eae4bcf8f78502fcd5467c6d7167c` tahsisi bulundu. Kaynak aşaması 5 ve açık anapara 0, hazine çekimini gösterdi. Bu kontrol geçmiş canlı pozisyonun okunmasıdır. Test ağında teslimat öncesi kontrollü yeniden başlatma ve ekonomik tahsis kabulü açık. [Rota ve bağımlılıklar](ROUTE.md#test-ağı-teknik-kontrolü--5-aralık-2026)

### İki açık kabulün tekrar sınanması

| Kanıt türü | Kontrol | Sonuç |
|---|---|---|
| Yerel birim testleri | `npm test` | Tam sentetik girdilerde deterministik karşılaştırma. Tarihsel gas ve teknik relayer ücreti reddedildi. Masraf avantajı sildiğinde `yerinde kal` ve boş çağrı doğrulandı. |
| Yerel Anvil fixture | `npm run test:route-operator`, teslimat duraklatma dosyası etkin | Kaynak blok 21 ve hedef aşama 0 iken yeni süreç aynı tahsis ve pozisyonu izledi. Blok 24’te tek hedef yatırım. Blok 31’de son çekim. Hazine 1000 → 1000 TEST ve açık anapara 0. |
| Test ağı salt okunur | `npm run route:economics -- --candidate=0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | Teknik havuzun dayanağı, yatırma ve bozdurma önizlemesi doğrulandı. Bağımsız havuz ve tam güncel ekonomik girdiler bekleniyor. Karar `veri yetersiz`, çağrı `null`. |
| Test ağı simülasyonu | Gerçek hazine ile 0,1 test USDC onay çağrısı | Fuji 62112476’da gas tahmini alındı. Yeni izin verilmedi. Manuel gidiş, kasa harcama izni olmadığı için simüle edilemedi. |
| Test ağı geçmiş makbuz ve salt okunur durum | Operatör politika 2 ve 3 incelemesi | Fuji 62112495 yeni tahsis için eski Dispatch bloğu engelini bildirdi. Fuji 62112497 önceki pozisyon için çekim tamamlandı ve açık anapara 0 döndürdü. Yeni canlı işlem yapılmadı. |

Yerel tahsis `0xf1910a6c64d98f9805c9a8701d18fb3586272ad1624e05ac3990299a5f3e94ad`, yerel pozisyon `0x7d47a430feb449c615b4060dc805c038bce5f1e162eaac2d9f2a436eaf6ff0f2`. Test ağı teslimat öncesi yeniden başlatma kabulü açık. [Rota ölçümleri](ROUTE.md#ekonomik-rota-kabul-kontrolü--5-aralık-2026) · [Ayrı test dağıtımı taslağı](TESTNET-RUN.md#ayrı-test-dağıtımı-taslağı)
