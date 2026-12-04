# Faz 8 · Fuji–Dispatch gidiş-dönüş kaydı

**Tamamlandı.** 4 Aralık 2026 saat 13:59:51 UTC’de Fuji blok 62089342’de hazineye 0,1 test USDC aktarıldı. Çekim gas gideri 9824800 wei AVAX. Hazine bakiyesi 20 test USDC olarak doğrulandı. [Fuji çekim makbuzu](https://testnet.snowtrace.io/tx/0x93a1f16931bd0a9ba49642a8c658873cef5fa537f5928c0f9576c3949f61f765)

Dispatch çıkışı 4 Aralık 2026 saat 13:57:09 UTC'de blok 34965'te onaylandı, 0,1 sarılı test USDC bozduruldu ve geri gönderildi. Gas 0,0005378895 DIS. Fuji kasasına aynı UTC saniyesinde blok 62089234'te tam 0,1 test USDC teslim edildi; teslimat gas gideri 119032960 wei AVAX. [Dispatch çıkışı](https://subnets-test.avax.network/dispatch/tx/0x76c1874687bb6375d18857c43074a18aa2ccf34d67fc54d7bd042a5688f610ef) · [Fuji teslimatı](https://testnet.snowtrace.io/tx/0x34408de781c48cbf99e792526cce90101046528a316c3c92b7b434cc3acd42b2)

Fuji gidişi blok 62088955'te saat 13:51:08 UTC'de onaylandı, 0,1 test USDC ve 78189760 wei AVAX gas. Dispatch saat 13:51:11 UTC'de komutu blok 34963'te, tokenı blok 34962'de aldı. Pozisyon `0xfb6339decb7f13440981198b516b7a6c5419c42ad4f1ee4febbdf56a42b312c9` için beklenen ve teslim edilen tutarlar 100000 alt birim. Teslimat işlemlerinde 0,0005142195 ve 0,0007188105 DIS gas harcandı. [Fuji gönderimi](https://testnet.snowtrace.io/tx/0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab) · [Dispatch komutu](https://subnets-test.avax.network/dispatch/tx/0xcd9d5a6a1bf163ce230d321157af62463651d2a430458716bd279c1f74ef2faf) · [Dispatch token teslimi](https://subnets-test.avax.network/dispatch/tx/0x77f564d3150ad0f4ff2ae6b6a582ca35a73b5f12b830bb8613afdd6847f22c40)

Dispatch kasası 4 Aralık 2026 saat 13:40:14 UTC'de Fuji kasasına bağlandı. Blok 34961, gas 0,0000693675 DIS, taşınan USDC 0. Karşılıklı eşler Fuji 62088505 ve Dispatch 34961 bloklarında doğrulandı. [Dispatch eşleme işlemi](https://subnets-test.avax.network/dispatch/tx/0x8690943a938ff3660d5f251a8849e3cf37597bde8c99c8bcabf921eaa5bbcf13)

**İlk fonlama kontrolü.** 4 Aralık 2026'da hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041` için Fuji blok 62080219 ve Dispatch blok 34956 civarında kontrol yapıldı. Fuji test USDC 0, Fuji AVAX 0, Dispatch DIS 0. Başlatılan transfer veya yoldaki fon yok. Hedef deneme tutarı 0,1 test USDC.

## Gerçek sözleşme ön kontrolü

Fuji blok 62080154'te home kod özeti `0xe2dc6e83f3e87779a0a317a85b004a6154476aa44b06925819c4057ab5451262`; Dispatch blok 34956'da remote kod özeti `0x55d3df4995827f366e81ff5461302599b5a27ab753fdf60f4fd6ea071ffe9256`. İki runtime içinde de AsyncRoute'un sendAndCall seçicisi 0x65690038 ve altı parametreli receiveTokens seçicisi 0x94395edd bulundu. Kaynak protokol alıcıya harcama izni verir; alıcı tam tutarı transferFrom ile çeker. Callback başarısızsa veya izin tamamen harcanmazsa kalan tutar fallbackRecipient adresine yönlendirilir. Bu koşumda her iki yöndeki fallback adresi hazine hesabıdır. Uygulama ICM komutunu ve token teslimini ayrı doğrular. Seçici kontrolü çalışan uçtan uca teslimat veya birebir kaynak kod eşlemesi değildir. [Remote teslimat kodu](https://github.com/ava-labs/icm-contracts/blob/main/contracts/ictt/TokenRemote/ERC20TokenRemoteUpgradeable.sol)

## Çalıştırma ve devam

İmza sayfasını ayrı terminalde `npm run phase8:sign` ile açın. Varsayılan adres http://127.0.0.1:4188/ ve portu SIGN_PORT ile değiştirebilirsiniz.

Proje kökünde `npm ci`, `forge build --root contracts` ve `npm run phase8 -- 0xe5a5fD12e3f9360838A5FD36372499db5999C041` çalıştırılır. İlk imza Dispatch üzerinde test havuzu dağıtımı içindir; 0 USDC, gas DIS. Sonra kaynak ve hedef kasalar dağıtılır, eşleri bağlanır, tam 0,1 USDC için izin ve gönderim hazırlanır. Ekip havuzu başlangıçta boştur. Sponsor katkısı bu denemede planlanmamıştır.

Komut her imza için özeti terminalde, tam EVM isteğini .phase8/next.json içinde verir. Aynı cüzdan ve proje dizini kullanılmalıdır. İmzalı işlemin hash'i ile `npm run phase8 -- <açık-adres> <hash>` çalıştırılır. Komut gönderici, nonce, hedef, calldata ve değeri karşılaştırır. Makbuz onaylandıktan sonra normal komut sonraki adımı hazırlar. İşlem yayınlanıp hash kaybolduysa imza isteği oluşturulduğu bloktan itibaren hazine nonce'u aranır. Bekleyen işlemde aynı nonce korunur. Journal ve sözleşme derleme çıktılarını koşum boyunca saklayın. Uyuşmayan nonce veya başarısız makbuzda durup zinciri inceleyin.

Her makbuz .phase8/journal.json içinde ağ, hash, blok, UTC, gerçekleşen olaylar ve gasUsed × effectiveGasPrice ile saklanır. Teslimat gecikirse hedef pozisyon kaydı okunur. Teslimat görünmüyorsa messenger ve transferrer olaylarından CallFailed, fallback hazine bakiyesi ve relayer durumu ayrıca incelenir. Başka bir gidiş başlatılmaz.

## Son bakiye ve ücret mutabakatı

Operatör kurulumu için ayrı yatırım teyidi 4 Aralık 2026 saat 14:02:56 UTC'de Dispatch blok 34966'da gönderildi ve saat 14:02:57 UTC'de Fuji blok 62089484'te işlendi. Fuji kasasının `confirmedPool()` değeri Dispatch test havuzuyla eşleşti. Teyit için hazine 0,000342234 DIS, relayer 0,0000000000808032 test AVAX harcadı. Bu giderler aşağıdaki gidiş-dönüş toplamlarına dahil değildir. [Dispatch teyidi](https://subnets-test.avax.network/dispatch/tx/0xfcac761b9d50fe964000d69de35314e1d5ec74d6bac7463a58e268f0a0b985b7) · [Fuji teyit teslimatı](https://testnet.snowtrace.io/tx/0x56b328eb77164350f82b5e85dc583aa172dcc3c00df5748335532ec9dedb684d)

Hazine cüzdanı başlangıçta ve bitişte **20 test USDC** tuttu. Gönderilen, yatırılan, bozdurulan ve cüzdana dönen tutar **0,1 test USDC**. Gerçekleşen havuz getirisi 0 test USDC ve kaynak açık anapara 0. Gidişten hedef kasaya token teslimi 3 saniye, gidişten son cüzdan çekimine 8 dakika 43 saniye sürdü. Süreler blok zamanlarından ölçüldü.

| Ödeyen | Fuji test AVAX | Dispatch DIS |
|---|---:|---:|
| Hazine, dağıtım ve eşleme dahil | 0,00000000040583168 | 0,005376297 |
| Relayer, teslimat makbuzları | 0,00000000011903296 | 0,00123303 |

## Fonlama güncellemesi · 4 Aralık 2026
Fuji blok 62080574 ve Dispatch blok 34957 kontrolünde hazine 0,5 test AVAX ve 2 DIS tuttu. Dispatch havuz dağıtımı simülasyonu 1.078.898 gas verdi. İlk imza bekleniyor; henüz koşum işlemi gönderilmedi.

Dispatch havuz dağıtımı doğrulandı. Blok 34958, 4 Aralık 2026 10:59:33 UTC, işlem 0x3d6e5341ff0645fa354985f391aab5e10f7eaa44f889535ae64c9a8775e4421a, havuz 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374. Gönderilen USDC 0, gas gideri 0,0016038675 DIS.
Fuji kaynak kasa dağıtımı. Hash 0xb4c45a46b4a5b8d8d092e42055a35cbcae67d5bc0e0e0bf264f21f45fdd6efc7, blok 62081023, UTC 2026-12-04 11:04:24Z, kasa 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374, ücret 301549920 wei AVAX, taşınan USDC 0.
Dispatch hedef kasa dağıtımı. Hash 0x60d236b3fbebb12d60863e4dcb4483666c9d49b45d7b32cf21c0b1d202871e2f, blok 34959, UTC 2026-12-04 11:06:06Z, kasa 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce, ücret 2862117000000000 wei DIS, taşınan USDC 0.
Fuji kaynak eşlemesi. Hash 0x3b53efa6a0541b6289fd96215e5f6e8c8344223b7049df662e488de9d0e01291, blok 62081403, UTC 2026-12-04 11:12:03Z, ücret 7397280 wei AVAX, taşınan USDC 0. peer() Dispatch kasası 0x4ca4a300D18F7f1f6889e923E1c32db4cf1a55Ce döndürdü.

Fuji harcama izni 4 Aralık 2026 saat 13:49:05 UTC'de blok 62088861'de onaylandı. İzin 0,1 test USDC ve gas 8869920 wei AVAX. İşlem 0x97af68192e34dbe642667af7d14060ddcd1f5c929b60eff4e741a46cdcb6a9f5.

Dispatch havuz girişi 4 Aralık 2026 saat 13:53:02 UTC'de blok 34964'te onaylandı. 0,1 sarılı test USDC havuza girdi ve hedef kasaya 100000 pay alt birimi basıldı. Gas 0,0003030555 DIS. İşlem 0x4c0462358e61c72a450516724c3dc1d15d1addaacecb2f582e2634c3f88fb42c.

## Faz 13 · Makbuzların yeniden doğrulanması

### A · Gerçek manuel test ağı işlemleri

Pozisyon `0xfb6339decb7f13440981198b516b7a6c5419c42ad4f1ee4febbdf56a42b312c9`. Fuji `43113`, Dispatch `779672`. Fuji ve Dispatch makbuzları `eth_getTransactionReceipt`, blok zamanları `eth_getBlockByNumber` ve hazine bakiyesi blok numarası sabitlenmiş `balanceOf` çağrısıyla yeniden okundu. Makbuz gönderenleri hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041` ve relayer `0x09c00b61a37187c4762eaec92fed4a53d019702a`.

| Adım | Ağ / blok | Gönderen | Gerçekleşen tutar | Makbuz |
|---|---|---|---|---|
| Gidiş | Fuji / 62088955 | Hazine | 0,1 test USDC | [Gönderim](https://testnet.snowtrace.io/tx/0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab) |
| Token teslimi | Dispatch / 34962 | Relayer | 0,1 sarılı test USDC | [Teslimat](https://subnets-test.avax.network/dispatch/tx/0x77f564d3150ad0f4ff2ae6b6a582ca35a73b5f12b830bb8613afdd6847f22c40) |
| ICM komutu | Dispatch / 34963 | Relayer | Token hareketi 0 | [Komut](https://subnets-test.avax.network/dispatch/tx/0xcd9d5a6a1bf163ce230d321157af62463651d2a430458716bd279c1f74ef2faf) |
| Havuz girişi | Dispatch / 34964 | Hazine | 0,1 sarılı test USDC, 100000 pay alt birimi | [Yatırım](https://subnets-test.avax.network/dispatch/tx/0x4c0462358e61c72a450516724c3dc1d15d1addaacecb2f582e2634c3f88fb42c) |
| Çıkış ve dönüş | Dispatch / 34965 | Hazine | 0,1 sarılı test USDC | [Çıkış](https://subnets-test.avax.network/dispatch/tx/0x76c1874687bb6375d18857c43074a18aa2ccf34d67fc54d7bd042a5688f610ef) |
| Dönüş teslimatı | Fuji / 62089234 | Relayer | 0,1 test USDC | [Teslimat](https://testnet.snowtrace.io/tx/0x34408de781c48cbf99e792526cce90101046528a316c3c92b7b434cc3acd42b2) |
| Hazine çekimi | Fuji / 62089342 | Hazine | 0,1 test USDC | [Çekim](https://testnet.snowtrace.io/tx/0x93a1f16931bd0a9ba49642a8c658873cef5fa537f5928c0f9576c3949f61f765) |

Hazine bakiyesi blok 62088954'te 20, blok 62088955'te 19,9 ve blok 62089342'de 20 test USDC. Havuz sonucu 0 test USDC. Gidiş-dönüşün yukarıdaki adımlarında hazine 0,00000000008801456 test AVAX ve 0,000840945 DIS, relayer 0,00000000011903296 test AVAX ve 0,00123303 DIS harcadı. Önceki kurulum, izin ve ICM yatırım teyidi giderleri bu tur toplamına dahil edilmedi.

### B ve C · Salt okunur test ağı ön kontrolü

4 Aralık 2026'da Fuji blok `62104754` (20:00:13 UTC) ve Dispatch blok `34973` (16:59:57 UTC) okundu. Kayıtlı operatör `0x04D4CFc0cB1A73e0806c2c10347780A31992aD68` Fuji'de 0,099999999918590080 test AVAX ve Dispatch'te 0 DIS tutuyordu. Hazine bakiyesi 20 test USDC, kasaya tanınan izin ve açık anapara 0, hedef kasanın sarılı test USDC bakiyesi 0. Politika sürümü `1`, limit 0,1 test USDC, süre sonu 15:05:28 UTC. `--review` yeni politika ve tam 0,1 test USDC izin çağrılarının imzasız taslağını üretti. Hesap için hizmete bağlı keystore görülmedi.

| Kontrol | Ağ / blok | `eth_call` göndereni | Simülasyon sonucu |
|---|---|---|---|
| Güncel teklif zamanı, süresi dolmuş mevcut politika sürümü 1 | Fuji / 62104754 | Kayıtlı operatör | `automate` → `stale` |
| Güncel teklif zamanı, etkin olmayan sürüm 2 | Fuji / 62104754 | Kayıtlı operatör | `automate` → `policy` |

Simülasyonlar yayın ve gas harcaması üretmedi. Faz 10'un eski veri, limit ve teklif tekrarı için ayrı simülasyon kaydı korunuyor. Faz 13'te o tarihsel blokta yapılan `eth_call` tekrarına RPC HTTP hatası verdi. B için sürekli operatör yayını, süreç kesintisi ve çekim için yeni test ağı makbuzu yok. C için etkin politika altında bağımsız canlı engelleme koşumları ve yoldaki pozisyonla iptal ve çekim açık. Sürekli operatör ile yerel B/C ayrıntıları kabul raporunda. [Yerel fixture kayıtları](MVP-ACCEPTANCE.md#b-ve-c--yerel-işlem-kanıtları)

## Sürekli operatör · İkinci test ağı ön kontrolü

4 Aralık 2026 tarihinde salt okunur RPC kontrolleri yapıldı. Fuji `43113`, Dispatch `779672`. İki kasa ve köprü çifti karşılıklı eşleşti. Fuji kaynak tokenı `0x5425890298aed601595a70AB815c96711a31Bc65`. Dispatch havuzu `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374`, varlığı `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99`. Her iki token 6 ondalıklı.

| Ağ | İlk gözlem bloğu, UTC | İkinci gözlem bloğu, UTC |
|---|---|---|
| Fuji | 62105200, 20:10:37 | 62105210, 20:11:01 |
| Dispatch | 34973, 16:59:57 | 34973, 16:59:57 |

Yaklaşık 25 saniye arayla yapılan gözlemlerde Dispatch RPC yanıt verdi ve aynı blok hash'ini döndürdü (`0x2bc82689d9f53d12c8ffef816629efdc9a9de82a7de5d7c2626185d0a17d3d2a`). Son gözlemde Dispatch başı Fuji başından yaklaşık 3 saat 11 dakika gerideydi. Bu gözlem aralığında Dispatch blok ilerlemesi doğrulanamadı.

| Adres | Fuji test AVAX | Dispatch DIS |
|---|---:|---:|
| Hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041` | 0,399999999546076 | 1,993440524 |
| Süresi dolmuş politika sürümü 1'in operatörü `0x04D4CFc0cB1A73e0806c2c10347780A31992aD68` | 0,099999999918590080 | 0 |
| Yeni yerel imzalayıcının açık adresi `0xf397da69778A49319DE0FC07993f958fC0f26142` | 0 | 0 |

Hazine 20 test USDC tutuyor. Anapara ve kasa izni 0. Kaynak kasa nonce'u ile bulunan iki pozisyon da Fuji'de dönmüş, çekilebilir bakiyesi 0 ve Dispatch'te payı 0. Hazine geçmiş bakiyesi 62088954, 62088955 ve 62089342 bloklarında 20 → 19,9 → 20 tekrar okundu. Yeni gidiş başlatılmadı.

Yeni imzalayıcının açık adresi repo dışındaki şifreli keystore'dan doğrulandı. `--review` Fuji hazinesi için 0,1 test USDC limitli, 0,01 test USDC asgari avantajlı, 19,9 test USDC rezervli bir saatlik politika ve ayrı 0,1 test USDC izni taslakları üretti. Fonlama doğrulandıktan sonra süreli taslak yeniden oluşturulmalı. `--inspect-fixture` Fuji blok 62105267 ve Dispatch 34973'te sürüm 1'in kullanılmış teklifini reddetti. Bu kontrolde yeni tahsis, C için yeni iptal veya çekim işlemi ve AVAX/DIS harcaması oluşmadı. Önceki MetaMask makbuzları tarihsel kayıt olarak duruyor.

Dispatch `34954–34973` aralığındaki ERC-4626 `Deposit` olaylarının ikisi de fixture havuzundan geldi. Taramada başka bir aday görünmedi. Blok 34973'te `totalAssets`, `totalSupply` ve hedef kasanın `maxWithdraw` değeri 0, `previewDeposit(100000)` değeri 100000. Verinin geçerliliği 17:04:57 UTC'de sona erdi. Ekonomik kontrol `veri yetersiz`, `calls: null` döndürdü. Geçmiş gidiş teslimi iki turda da 3 saniye, dönüş teslimi sırasıyla 0 ve 1 saniye. İmzalar dahil toplam 523 ve 590 saniye. Geçerli ileri dönem süre ve ücret tahmini ile test AVAX/DIS dönüşüm kuru eksik. [Avalanche RPC yapılandırması](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

### Operatörün Dispatch fonlaması

Dispatch blok **34974**, 4 Aralık 2026 **20:14:20 UTC**. Hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041`, operatör `0xf397da69778A49319DE0FC07993f958fC0f26142` adresine **0,01 DIS** gönderdi. Makbuz başarılı, hazine gas gideri **0,0000315 DIS**. Operatörün blok 34974'teki bakiyesi **0,01 DIS**. RPC'de blok 34973'ten 34974'e ilerleme doğrulandı. Aynı kontrolde operatörün Fuji test AVAX bakiyesi 0. [Dispatch fonlama makbuzu](https://subnets-test.avax.network/dispatch/tx/0x26629620a697b3ab52df6bd9ec585318bdfd0da97711165222c5f5d318da03eb)

### Operatörün Fuji fonlaması

Fuji blok **62105463**, 4 Aralık 2026 **20:16:49 UTC**. Hazine aynı operatöre **0,01 test AVAX** gönderdi. Makbuz başarılı, hazine gas gideri **0,00000000000336 test AVAX**. Sonraki okumada operatörün Fuji bakiyesi **0,01 test AVAX**, Dispatch bakiyesi **0,01 DIS**. Hazine politikası ve ayrı token izni için `eth_estimateGas` sırasıyla 52128 ve 56240 gas döndürdü. İlk imzasız istek Fuji hazine nonce'u 10 ile hazırlandı. [Fuji fonlama makbuzu](https://testnet.snowtrace.io/tx/0xf00612e14210f3d4cf15b1d9523bb3b40325e09f9b8702e0ef997f093c616240)

### Hazine politikası · Sürüm 2

Fuji blok **62105588**, 4 Aralık 2026 **20:19:58 UTC**. Hazine nonce 10 ile operatör `0xf397da69778A49319DE0FC07993f958fC0f26142` adresine 0,1 test USDC açık anapara limiti tanımladı. Asgari bildirilen net 0,01 test USDC, rezerv 19,9 test USDC, son geçerlilik 21:18:02 UTC. İşlem imzasız istekle eşleşti, başarılı oldu ve hazine **0,0000000000082776 test AVAX** gas ödedi. Blok 62105621'de izin ve açık anapara 0. Tam 0,1 test USDC harcama izni hazine nonce 11 ile hazırlandı. [Fuji politika makbuzu](https://testnet.snowtrace.io/tx/0xb02f25abccac9f16f6f663370758dbdc40e6fc19b5a39dce92cb1e86c2e47761)

### B · Sürekli operatörün teknik tahsisi

Fuji blok **62105669** 20:21:45 UTC'de hazine tam **0,1 test USDC** izin verdi ve **0,00000000000886992 test AVAX** gas ödedi. Blok 62105695'te hazine bakiyesi 20 test USDC ve açık anapara 0. [Fuji izin makbuzu](https://testnet.snowtrace.io/tx/0x87a5fa2d3e28921b4693323e90cba346b127602b299bce8329c1b6437b0890ce)

Pozisyon `0xedfb899af6e7d4fa7551c355034ad266d5a99044855bba2dc5792cb3f0af5a6c`, teklif `0xe26999f0032153cf53dd36d96d2ef2b7f5b8bddb02c2ef22d987f354db623f7b`, politika sürümü 2. Teklifte 100000 asgari pay ve 25000 alt birim varsayımsal net avantaj kullanıldı. Operatörün yerel şifreli imzalayıcısı tahsisi ve hedef yatırımı imzaladı.

| Adım | Ağ / blok / UTC | Gönderen | Tutar ve gas | Makbuz |
|---|---|---|---|---|
| Tahsis | Fuji / 62105739 / 20:23:17 | Operatör | 0,1 test USDC, 0,00000000008387552 test AVAX | [Gönderim](https://testnet.snowtrace.io/tx/0x66576753645575a0c7b5907200c2ea63de0eae4bcf8f78502fcd5467c6d7167c) |
| Token teslimi | Dispatch / 34975 / 20:23:19 | Relayer | 0,1 sarılı test USDC, 0,0007188105 DIS | [Teslimat](https://subnets-test.avax.network/dispatch/tx/0x94eec654b0f4017f20975a779e1950ec79d4ab4d04ade0483e9040c24574019f) |
| ICM komutu | Dispatch / 34976 / 20:23:20 | Relayer | Token hareketi 0, 0,0005421735 DIS | [Komut](https://subnets-test.avax.network/dispatch/tx/0xe638b3fa71fc403938227a7e1a83175df61a23aebf0227922fbeb2f9ce2266c6) |
| Havuz yatırımı | Dispatch / 34977 / 20:23:25 | Operatör | 0,1 sarılı test USDC, 100000 pay, 0,0003030555 DIS | [Yatırım](https://subnets-test.avax.network/dispatch/tx/0x30e429ab1d7066b3faf5b9ae3770761a7392122523ea6e81ac390dc8c45bfc2a) |

İlk operatör süreci yayından sonra kapandı. Kaynak makbuzu alınırken Dispatch başı 34974 ve hedef durum boştu. Aynı journal ile başlayan yeni süreç aynı teklif, tahsis hash'i ve pozisyonu buldu. Sürecin ilk okumasında hedef teslimatı tamamlanmıştı. Hedef teslimatından önce yeni sürecin pozisyonu okuduğuna dair test ağı kabulü açık. Fuji makbuzunda bir `Automated`, Dispatch'te bir `Invested` olayı var. Hazine bakiyesi 19,9 test USDC, açık anapara ve hedefte payların varlık karşılığı ayrı ayrı 0,1 test USDC.

### C · Etkin politikayla salt okunur engelleme

| Kontrol | Fuji blok | Girdi ve sonuç |
|---|---:|---|
| Limit | 62105695 | Operatör gönderenli `eth_call`, 100001 alt birim için `principal limit`. |
| Eski veri | 62105712 | `--inspect-fixture --age-seconds=301`, eski veri nedeniyle ret. |
| Yüksek masraf | 62105713 | `--inspect-fixture --fee-units=100000`, net avantaj yok. |
| Açık anapara | 62105778 | 0,1 test USDC açıkken ek 0,1 için operatör gönderenli `eth_call` sonucu `principal limit`. |
| Teklif tekrarı | 62105780 | Aynı teklif için `--inspect-fixture` sonucu zincirde kullanılmış. |

İlk inceleme grubunda Fuji blok 62105711–62105716 boyunca operatör nonce'u 0, kaynak pozisyon sayacı 2 ve açık anapara 0 kaldı. İlk tahsis ve hedef yatırımı sonrasında yapılan limit ve tekrar kontrollerinde operatörün Fuji nonce'u 1 kaldı. İptal için hazine nonce 12 ile imzasız istek hazırlandı. Fonun son doğrulanmış konumu Dispatch havuzu.

### C · Politika iptali ve açık pozisyon

Hazine, Fuji blok **62106067**, 4 Aralık 2026 **20:30:57 UTC**'de nonce 12 ile politikayı iptal etti. Yeni sürüm **3**, operatör adresi sıfır. Hazine gas gideri **0,00000000000899648 test AVAX**. Fuji blok 62106097'de önceki operatör adresinden `automate` simülasyonu `policy` ile geri döndü. Blok 62106101'de salt okunur operatör incelemesi etkin politika olmadığını bildirdi. Operatör nonce'u 1 kaldı. Eski sürümün journal'ı aynı pozisyonu Dispatch blok 34977'de havuzda izledi. Açık anapara 0,1 test USDC. Hazine hesabından `returnFunds` için **362606 gas** ve asgari **0,1 test USDC** dönüş simüle edildi. Dispatch nonce 9 ile çıkış imzası hazırlandı. [Fuji iptal makbuzu](https://testnet.snowtrace.io/tx/0x565681d226bc05c82ed7d4d5fd2d828604addeddd819b253e1bc7d25aa85929a)

### B/C · Havuz çıkışı ve Fuji kasasına dönüş

Dispatch blok **34978**, 4 Aralık 2026 **20:32:39 UTC**. Hazine, iptal sonrası 100000 pay alt birimini bozdurdu ve **0,1 sarılı test USDC** gönderdi. Pay ve teslim alınmış varlık bakiyeleri hedef pozisyonda 0 oldu. Hazine gas gideri **0,0005378895 DIS**. [Dispatch çıkış makbuzu](https://subnets-test.avax.network/dispatch/tx/0x78ad6a98c4898d5d0d87f46478c34820ae3023e449bc6b07ba78e85507fd77d3)

Fuji blok **62106141**, 4 Aralık 2026 **20:32:40 UTC**. Relayer `0x09c00b61a37187c4762eaec92fed4a53d019702a`, aynı pozisyon için **0,1 test USDC** teslim etti. Relayer gas gideri **0,00000000011903296 test AVAX**. Blok 62106161'de Fuji kasasında 0,1 test USDC çekilebilir, açık anapara **0**, hazine cüzdanında **19,9 test USDC**. Son çekim için **62220 gas** simülasyonu geçti. Hazine nonce 13 ile imza isteği hazırlandı. [Fuji dönüş makbuzu](https://testnet.snowtrace.io/tx/0x42f1abc1610ba986d7cf4e3b4bc086cefdd32235cb241a96b93e542a6ce98b4f)

### B/C · Hazine çekimi ve mutabakat

Fuji blok **62106207**, 4 Aralık 2026 **20:34:15 UTC**. Hazine nonce 13 ile aynı pozisyondan **0,1 test USDC** çekti ve **0,0000000000098248 test AVAX** gas ödedi. Makbuz imza isteğiyle eşleşti. Fuji blok 62106232 ve Dispatch blok 34978'de hazine cüzdanı **20 test USDC**, kaynak kasa bakiyesi **0**, açık anapara **0**, hedef kasanın sarılı test USDC ve havuz payı bakiyeleri **0**. Kasa izni sıfır ve politika sürümü 3 iptal edilmiş durumda. [Fuji çekim makbuzu](https://testnet.snowtrace.io/tx/0x3b993098b49322fb60f1fc92629c691acbb471b3e86da4177ed9e0f5e71f833f)

Gidiş, yatırım, bozdurma, Fuji teslimi ve hazine çekimi **100000 alt birim**. Gerçekleşen havuz getirisi **0 test USDC**. Zincir olaylarında kaynakta bir `Automated`, hedefte bir `Invested` doğrulandı. Operatör nonce'u Fuji ve Dispatch'te ayrı ayrı 1. Son salt okunur operatör çıktısı aynı teklif ve pozisyonla `Hazine çekimi tamamlandı`. İki hedef teslimi birlikte 3 saniye, dönüş 1 saniye, cüzdan imzaları dahil tur 658 saniye sürdü. Bunlar bu turun blok zamanı gözlemleridir.

| Ödeyen | Fuji test AVAX gas | Dispatch DIS gas |
|---|---:|---:|
| Hazine, politika, izin, iptal, havuz çıkışı ve son çekim | 0,0000000000359688 | 0,0005378895 |
| Operatör, tahsis ve hedef yatırım | 0,00000000008387552 | 0,0003030555 |
| Relayer, gidiş mesajı, token teslimi ve dönüş teslimi | 0,00000000011903296 | 0,001260984 |
| Hazine, operatör gas fonlama işlemleri | 0,00000000000336 | 0,0000315 |

Operatöre aktarılan 0,01 test AVAX ve 0,01 DIS gas bakiyesidir. Yukarıdaki son satır bu iki fonlama işleminin makbuz giderini gösterir. Son ekonomik kontrolde Dispatch blok 34978 için çekilebilir bakiye 0 ve sonuç `veri yetersiz`, `calls: null`.

## Aave V3 Fuji · Hazine yatırma ve çekme testi

5 Aralık 2026 Türkiye saatiyle, kaynakta kalma seçeneği için **0,1 test USDC** Aave V3 Fuji havuzuna yatırılıp aynı hazineye geri çekildi. Ağ Fuji `43113`, gönderen ve alıcı hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041`. İzin Circle test USDC `0x5425890298aed601595a70AB815c96711a31Bc65` üzerinde Aave Pool `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` için verildi. [Aave resmî Fuji dağıtımı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol)

| Adım | Fuji blok | Türkiye saati | Gerçekleşen gas | Gider (wei test AVAX) | Makbuz |
|---|---:|---|---:|---:|---|
| Tam 0,1 test USDC izin | 62107558 | 00:05:51 | 55437 | 8869920 | [İzin](https://testnet.snowtrace.io/tx/0x6457863d8c05785833ce37e5957af536146b75901c56563e616f2d18126aa14a) |
| Aave’ye 0,1 test USDC yatırma | 62107629 | 00:07:32 | 212304 | 33968640 | [Yatırma](https://testnet.snowtrace.io/tx/0x86e9c839cb3a8e24e1e0f810cbf89ad8ce5ed6a660e86f55b97273fed24af6e5) |
| Aave pozisyonunun tamamını hazineye çekme | 62107662 | 00:08:27 | 180573 | 28891680 | [Çekim](https://testnet.snowtrace.io/tx/0xd3331a2c95512613ceff136ad6562c8172b46fc500b99a7fd4e5c3c6af108a17) |

Toplam **448314 gas** ve **71730240 wei test AVAX**. Hazine test USDC bakiyesi **20 → 19,9 → 20**, aToken bakiyesi **0 → 0,1 → 0**. Son harcama izni **0**. Yatırma ile çekim arasındaki **55 saniyelik** gözlemde dönen tutar tam 0,1 test USDC. Bu kısa tutma süresinde en küçük token biriminde brüt getiri **0** olarak gerçekleşti. `route:economics` bu üç makbuzu `aaveHistory` alanında saklar. Net USDC maliyeti için geçerli dönüşüm kuru bekleniyor.

## Kontrollü teslimat ön kontrolü · 5 Aralık 2026

Salt okunur inceleme tamamlandı. Yeni transfer veya sözleşme dağıtımı yapılmadı. Geçmiş operatör tahsisi `0x66576753645575a0c7b5907200c2ea63de0eae4bcf8f78502fcd5467c6d7167c` iki ayrı `SendCrossChainMessage` kaydı içeriyor. [Fuji tahsis makbuzu](https://testnet.snowtrace.io/tx/0x66576753645575a0c7b5907200c2ea63de0eae4bcf8f78502fcd5467c6d7167c)

| Mesaj | Kimlik | İzin listesi | ICM teşviki |
|---|---|---|---:|
| Fuji kasa → Dispatch kasa, komut | `0xd22317d92cbf865f26617421513588f4667860cdf81619d6f4751028438a2dcf` | Boş, herkese açık | 0 |
| Fuji ICTT home → Dispatch remote, token | `0x8dd2f3aec4772c70daceaada6d46eccc1ce1454d041db0ad27597ed213c61a4a` | Boş, herkese açık | 0 |
| Dispatch ICTT remote → Fuji home, dönüş | `0xc43b15efe7c81bc0fd6147f2d7b10df372613f74a3f76225192eae5a237d048a` | Boş, herkese açık | 0 |

Gidiş komutu ve token teslimatı önceki turda birlikte 3 saniye, dönüş 1 saniye, imzalar dahil tam tur 658 saniye sürdü. Bunlar geçmiş ölçümlerdir. Sıfır ICM teşviki makbuza ait alan. Hizmet ücreti teklifi ve relayer’ın ödediği gas ayrı kalemlerdir. Teleporter izin listesinde teslimat çağrısını yapan `msg.sender` kontrol edilir. [Teleporter kaynak kodu](https://github.com/ava-labs/icm-contracts/blob/main/contracts/teleporter/TeleporterMessenger.sol) · [Dispatch çıkış ve dönüş gönderimi](https://subnets-test.avax.network/dispatch/tx/0x78ad6a98c4898d5d0d87f46478c34820ae3023e449bc6b07ba78e85507fd77d3)

Fuji blok 62112476 için gerçek hazine göndereniyle 0,1 USDC kasa izni 56.240 gas olarak simüle edildi. Fiyat 160 wei/gas, tahmin 8.998.400 wei test AVAX. Aynı blokta kasa izni 0 olduğundan manuel gidiş simülasyonunun önkoşulu sağlanmadı. Aşağıdaki tanısal hesap geçmiş operatör makbuzlarındaki gas kullanımını o anda okunan fiyatlarla çarpar. Dispatch gas fiyatı eski blok yanıtına dayanır. Karar motoru bu kolonları güncel teklif olarak kullanmaz.

| Adım | Geçmiş gas | Son okunan fiyatla tanısal native gider |
|---|---:|---:|
| Fuji izin | 55.437 | 8.869.920 wei test AVAX |
| Fuji operatör tahsisi | 524.222 | 83.875.520 wei test AVAX |
| Dispatch havuz yatırımı | 202.037 | 0,0003030555 DIS |
| Dispatch havuz çıkışı ve dönüş gönderimi, tek makbuz | 358.593 | 0,0005378895 DIS |
| Fuji son çekim | 61.405 | 9.824.800 wei test AVAX |

### Ayrı test dağıtımı taslağı

1. İlerleyen bir hedef test ağında ekip denetimli teslimat sağlayın. Mevcut dağıtımın açık mesajları nedeniyle bu test için ayrı kaynak ve hedef kasa ile, gerekiyorsa, ayrı kayıtlı ICTT home/remote kullanın. ICTT adaptörü veya sürümü seçildikten sonra her iki gidiş mesajında da izin listesinin gönderilen Teleporter zarfına geçtiğini doğrulayın. Sadece komutun izin listesini ayarlamak yeterli değildir. Gidiş komutu, token teslimi, teyit ve dönüş için imza toplayan relayer’ın teslimat gönderen adreslerini kaydedin.
2. Yeni tahsisten önce devreye alma turunda yetkili relayer ile iki yönlü teslimi sınayın. Yeni hedef kasanın çekilebilir varlığını ve dönüş yolunu doğrulayın. Yeni kontrollü turda önce iki gidiş mesajını bekletme koşulunu doğrulayın. Ardından hazine hesabı, politika, izin ve gas önkontrolleri geçince tek bir tahsis gönderin.
3. Başarılı Fuji makbuzundan teklif ve pozisyon kimliğini, komut ve token mesaj kimliğini alın. Hedefte her iki `messageReceived` sonucu false ve pozisyonun varlık/komut değerleri sıfırken süreci durdurun. Aynı journal ile başlayan süreçte bu kimlikleri yeniden doğrulayın. Açık tahsis makbuzunu bulamadığı durumda yeni tahsis göndermeyin.
4. Teslimatı serbest bırakın. Aynı pozisyonda bir hedef yatırım, bir dönüş ve bir cüzdan çekimi doğrulayın. Başlangıç ve bitiş hazine bakiyesini, açık anaparayı ve ödeyen hesaplara göre AVAX/DIS giderlerini uzlaştırın. Hedef 34978’de kalmaya devam ettiği ve kontrollü relayer erişimi doğrulanmadığı için bu tur başlatılmadı. [ICTT kayıt modeli](https://github.com/ava-labs/avalanche-interchain-token-transfer/blob/main/contracts/README.md) · [ICM teslimat ayarları](https://docs.avax.network/academy/avalanche-l1/interchain-messaging/06-relayer-deep-dive/02-restricting-relayers)
