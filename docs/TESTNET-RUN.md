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
