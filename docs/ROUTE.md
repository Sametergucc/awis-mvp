# Fuji C-Chain → Dispatch Testnet → Fuji C-Chain

[İncelenen test havuzları ve USDC ana ağ referansları](POOLS.md)

İnceleme tarihi 3 Aralık 2026. Tek ağ çifti üzerinde iki kullanım biçimi değerlendirildi. Protokol havuzu kullanan ekonomik rota için, ICTT ile taşınacak tokenı kabul eden ve çekilebilir likiditesi doğrulanmış bir Dispatch havuzu saptanamadı. Bu nedenle bu rota üzerinden uygulanabilir bir piyasa getirisi teklif edilemiyor. Teknik gösterim rotası aynı iki ağı kullanır ve ekibin dağıtacağı havuza dayanır.

| Bileşen | Durum | Kanıt, doğrulama yöntemi ve sonuç |
|---|---|---|
| Kaynak ağ | doğrulandı | Resmî Fuji C-Chain uç noktasında eth_chainId = 0xa869 (43113). |
| Hedef Avalanche L1 | doğrulandı | Resmî Dispatch testnet uç noktasında eth_chainId = 0xbe598 (779672). |
| Kaynak varlık | doğrulandı | Circle Fuji USDC adresi `0x5425890298aed601595a70AB815c96711a31Bc65`. Avalanche rehberinde 6 ondalık basamak. |
| Kaynak karşılaştırması | doğrulandı | Seçilen davranış USDC’yi faiz üretmeyen hazine cüzdanında tutmak. Aynı vade için brüt baz getiri %0, kalma seçeneğinde yeni işlem masrafı sıfır. Mevcut faizli pozisyon ayrı bir ürün senaryosudur. |
| ICM kaynak adresleri | doğrulandı | Ava Labs dağıtım tablosunda Fuji TeleporterRegistry `0xF86Cb19Ad8405AEFa7d09C778215D2Cb6eBfB228` ve yayımlanan TeleporterMessenger `0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf`. RPC kontrolü registry'nin seçtiği sürümü ayrıca okur. |
| ICM hedef yapılandırması | açık bağımlılık | Dispatch registry adresi, seçilen messenger sürümünün iki ağda uyumu ve güvenilen eş sözleşmeler Faz 4 öncesinde doğrulanacak. EVM zincir kimliklerine ek olarak iki ağın Warp blockchain ID değerleri gerekiyor. |
| Relayer | açık bağımlılık | İki yön için validator imzalarının toplanması, gas fonlaması ve teslimat, karşı zincirdeki alındı kayıtlarıyla sınanacak. Faz 4. |
| ICTT home ve remote | açık bağımlılık | Fuji’de test USDC’ye bağlı ERC20TokenHome ve Dispatch’te ERC20TokenRemote çifti için doğrulanmış kayıt yok. Sözleşme kodu, dayanak token, remote kaydı, varsa teminat gereksinimi ve geri dönüşte serbest bırakılabilen tutar kontrol edilecek. Faz 4. |
| Hedef token | açık bağımlılık | Remote sözleşmesinin oluşturacağı sarılı test USDC. Adres ve gerçek decimals() dağıtım sonrası okunacak. Planlanan hassasiyet 6; birim dönüşümü ve küçük tutar gidiş-dönüşü Faz 4 kabulüne dahil. |
| Piyasa havuzu | açık bağımlılık | Hedef tokenı kabul eden dağıtım, tutara göre getiri, çıkış likiditesi ve ücretler birincil protokol kaydı ve blok okumalarıyla doğrulanmalı. Ekonomik teklif için Faz 3 veri bağımlılığı. |
| Teknik gösterim havuzu | test fixture’ı | Ekip tarafından dağıtılması planlanan ERC-4626, henüz adresi yok. Test sponsoru kendi köprülenmiş tokenından havuza ek bakiye aktarır. Sabit pay sayısında pay başına varlık artar. Faz 2’de yerelde, Faz 4’te hedef test ağında yatırma ve çekme bakiyeleriyle ölçülür. Sponsor katkısı piyasa APR’si olarak yıllıklaştırılmaz. |
| Gas varlıkları | doğrulandı | Fuji’de test AVAX, Dispatch’te DIS gerekir. Gönderici ve ilgili teslimatları yapan relayer kendi zincirinde yerel gas öder. USDC bakiyesi bu gereksinimi karşılamaz. |
| Gas, ücret ve süre bütçesi | açık bağımlılık | Faz 3 için gidiş, hedefte giriş/çıkış, dönüş, relayer ücreti ve kasadan çekim ayrı ölçülür. İşlem başına gas ve birim fiyat blokta kaydedilir. Test varlıklarının piyasa fiyatı varsayılmaz. Karşılaştırılabilir maliyet veya zaman tahmini yoksa karar veri yetersizdir. Fonlama ve gerçek süre Faz 4’te iki yönlü ölçülür. |

## Kanıt ve tekrar kontrol

3 Aralık 2026 tarihli salt okunur denetimin blok kayıtları:

| Ağ | Blok ve hash | Gözlem |
|---|---|---|
| Fuji | 62039356 · `0x8b48e602b15890b6c467d8f881293677e50c20c8252f094f6d191037522dcc01` | USDC kodu mevcut, decimals() = 6. Registry ve messenger kodu mevcut. Registry’nin getLatestTeleporter() sonucu tablodaki messenger adresiyle eşleşti. |
| Dispatch | 34953 · `0xeff47c8aafe9a8d5fe4d7459979a9ea370f98d8d17bf6bcf5ae03a2eeba0a6de` | Aynı messenger adresinde kod mevcut. Registry seçimi, relayer erişimi ve ICTT transferi ayrıca doğrulanmalı. |

`npm run route:check` iki test ağında blok numarası/hash, ağ kimliği ve yayımlanan messenger adresinde kod varlığını okur. Fuji’de USDC decimals(), bytecode ve registry'nin getLatestTeleporter() sonucunu da kontrol eder. İşlem imzalamaz. Kod varlığı tek başına remote kaydı veya iki yönlü teslimat kanıtı sağlamaz.

Faz 4’te zincir adı ve adresin yanına dağıtım işlemi, blok hash’i, sözleşme sürümü ve karşı zincir kaydı eklenir. En küçük kullanılabilir tutarla gidiş-dönüşte alınan paylar, hedefte kalan bakiye ve kaynak cüzdanına dönen tutar mutabık olunca teknik rota kabul edilir.

## Birincil kaynaklar

- Ağ uçları ve Dispatch’in kullanım amacı. [Avalanche ağ yapılandırması](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)
- İhraççıdaki testnet adresi ve token hassasiyeti. [Circle adres listesi](https://developers.circle.com/stablecoins/usdc-contract-addresses) · [Avalanche Fuji USDC rehberi](https://build.avax.network/academy/avalanche-l1/native-token-bridge/01-erc20-to-native/04-deploy-erc20-token-home)
- Registry ve messenger adresleri ve sürüm uyumu. [Ava Labs dağıtım tablosu](https://github.com/ava-labs/icm-contracts/blob/main/contracts/teleporter/README.md)
- İki yönlü relayer ve ERC-20 home/remote kaydı. [Avalanche ICM altyapısı](https://build.avax.network/academy/avalanche-l1/interchain-messaging/04-icm-setup/01-overview) · [ICTT örneği](https://build.avax.network/docs/tooling/interchain-kit/token-transfer)
- Hedef ağın gas tokenı. [Avalanche Dispatch fonlama adımı](https://docs.avax.network/academy/avalanche-l1/erc20-bridge/04-tokens-on-multiple-chains/02-deploy-token-remote)

## Faz 7 · 4 Aralık 2026 tarihli yeniden doğrulama

Bu bölüm önceki incelemelerde açık bırakılan registry, Warp, token çifti ve tarihsel teslimat kayıtlarını günceller. Kontroller herkese açık RPC üzerinde blok, olay, bytecode ve view çağrılarıyla yapıldı.

| Ağ | UTC örnekleme | Son iki yükseklik | Blokların UTC zamanı | Son hash |
|---|---|---|---|---|
| Fuji · EVM 43113 | 10:41:55 ve 10:42:16 | 62079945 → 62079962 | 10:41:53 → 10:42:13 | `0x6653d8ecb6177978a035d0603165a942c85992052b10e9480ccaeee580c69070` |
| Dispatch · EVM 779672 | 10:41:55 ve 10:42:20 | 34956 → 34956 | her ikisi 07:14:19 | `0x38de48068f48a39a43bca861584dc2807833fd3f133fc61a5db0f640fb20cd8a` |

Dispatch önceki 34953 kaydından üç blok ilerledi. Son blok ilk örnekte yaklaşık 3 saat 28 dakika yaşındaydı. Kısa gözlem aralığında yeni blok görülmedi. Bu bulgu düşük aktiviteyle uyumludur; yazma işlemlerinin bugün zamanında kabul edileceğini kanıtlamaz.

**Warp ve ICM — doğrulandı.** Warp precompile getBlockchainID() Fuji'de `0x7fc93d85c6d62c5b2ac0b519c87010ea5294012d1e407030d6acd0021cac10d5`, Dispatch'te `0x9f3be606497285d0ffbb5ac9ba24aa60346a9b1812479ed66cb329f394a4b1c7` döndürdü. Fuji registry üst tablodaki adrestir. Ava Labs SDK Dispatch contracts.teleporterRegistry alanı `0x083e276d96ce818f2225d901b44e358dcfc5d606` gösteriyor. İkisinde de latestVersion() = 1 ve getLatestTeleporter() = `0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf`. Messenger runtime Keccak özeti iki ağda aynı: `0x06d9cee6b0c6a62fea8e5c54e0ceb754a763147be31dcb336187ab473398d6d1`. Registry sürüm numarası bir paket semver değeri değildir. [Ava Labs SDK](https://github.com/ava-labs/avalanche-sdk-typescript) · [Registry ve sürüm modeli](https://github.com/ava-labs/icm-contracts/blob/main/contracts/teleporter/registry/README.md)

**ICTT — mevcut aday zincirde eşleştirildi.** Dispatch blok 0–34956 arasında ERC-20 mint olayları tarandı. 132 yayıcı içinde USDC isimli adayların home adresi ayrıca sorgulandı. Dispatch `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99` için decimals() = 6, eski ABI'deki tokenHomeBlockchainID() = Fuji Warp ID ve tokenHomeAddress() = `0xfb1EaDC07C1c32DB63615D59a22aA59935F39c08`. Bu Fuji home'un tokenAddress() çağrısı Circle Fuji USDC adresini verdi. Remote isCollateralized() = true, tokenMultiplier() = 1. Home'un transferredBalances(Dispatch Warp ID, remote) kaydı **29,319996 USDC**, home'un toplam USDC bakiyesi **35,419996**, remote totalSupply **29,279996**. Farklı zincirlerden alınan bu anlık değerler bir gidiş-dönüş mutabakatı değildir. İki runtime içinde projenin sendAndCall seçicisi bulundu. Yeni getRemoteTokenTransferrerSettings çağrısı bu eski home üzerinde geri döndü. Canlı kullanımdan önce eski sürümün tam callback/gas/fallback davranışı sınanmalı. İlk tercih mevcut çifti kullanmak; uyumsuzluk çıkarsa yeni ERC20TokenHome/Remote dağıtıp kaydetmek. [Circle token listesi](https://developers.circle.com/stablecoins/usdc-contract-addresses) · [ICTT protokolü](https://github.com/ava-labs/avalanche-interchain-token-transfer)

**Relayer — tarihsel olarak iki yön doğrulandı.** Dispatch messenger olaylarında Fuji Warp ID ile eşleşen mesajlar bulundu. Fuji → Dispatch için mesaj `0x316059fe2eca818bc7b51ae13d65b4020e51581f91e1c740ed27a2d2dd905cc2` Dispatch messageReceived() = true; Dispatch işlemi `0x2b34a18ce36d51c0c68d7b467d134ad22804d481a2ba8a8c1e37cbf6a063024e`. Ters yönde mesaj `0x457c94430668fe20c14605b310c052a1e5603b74379aed2c34eab5fbab794f65` Fuji messageReceived() = true; Dispatch gönderim işlemi `0xde90e9591e2885d4ea9ec6f2efb2d04852523406368407ceb99d0656f51e96ba`. Bunlar genel ICM mesajlarıdır. Proje callback başarısı, bu token çiftiyle test transferi ve ücretsiz relayer'ın güncel hizmet durumu ayrıca doğrulanmalı.

**Havuz — açık bağımlılık.** Aynı Dispatch blok aralığında standart ERC-4626 Deposit(address,address,uint256,uint256) olayı için sıfır yayıcı bulundu. Henüz kullanılmamış bir havuz bu taramada görünmeyebilir. Doğrulanabilir havuz adresi bulunmadığından asset(), pay ondalığı, previewDeposit/maxDeposit ve previewRedeem/maxRedeem kabulü açık. Teknik rota için yereldeki test tokenını yeniden üretmek yerine mevcut remote tokenı dayanak alan tek ERC-4626 test havuzu ve iki ağda AsyncRoute uçları dağıtılmalı. Peer adresleri, alıcı fallback ve bağlı messenger/transferrer sabitlenmeli. Sponsor gerçekten köprülediği test USDC'yi havuza eklediğinde pay başına varlık artar. Bu katkı ayrı kaydedilir; piyasa getirisi varsayılmaz.

**Fonlama ve mentor desteği.** Kaynak hazineye Circle Faucet üzerinden Avalanche Fuji test USDC, Fuji dağıtım ve hazine imzalarına test AVAX, Dispatch dağıtım ve çıkış imzalarına DIS gerekir. Kendi relayer'ımız kullanılacaksa Dispatch'e teslim eden hesabın DIS, Fuji'ye teslim eden hesabın test AVAX bakiyesi gerekir. Miktarlar dağıtım simülasyonu ve gas tahmininden sonra belirlenir. Mentor desteğinde öncelik Dispatch'in aktif RPC/validator durumu, bu messenger için çift yönlü relayer ve DIS faucet erişimidir. [Circle Faucet](https://faucet.circle.com/) · [Avalanche Console](https://build.avax.network/console) · [Dispatch DIS edinme adımı](https://docs.avax.network/academy/avalanche-l1/erc20-bridge/04-tokens-on-multiple-chains/02-deploy-token-remote)

**Karar — şu bağımlılık bekleniyor:** Dispatch üzerinde güncel teslimat yapabilecek relayer ve gas erişimi, fonlanmış test hazine/dağıtım hesabı, hedef fixture havuzu ve iki uygulama ucu. Faz 8 dağıtım hazırlığı mevcut ICTT çiftiyle başlayabilir. Uçtan uca ödeme süresi ve geri çekim kanıtı açık kalır.

## Ekonomik rota · 4 Aralık 2026 salt okunur fizibilite

**Karar: Dispatch’te veri veya havuz bekleniyor.** Mevcut teknik rota ile tamamlanan turlar ayrı kabul kaydında duruyor. RPC taraması uygun getiri havuzu doğrulamadı. Karar motoru `veri yetersiz` ve `calls: null` üretti. [Teknik turun makbuzları](TESTNET-RUN.md#bc--hazine-çekimi-ve-mutabakat)

### Ağ ve sözleşme eşleşmesi

| Ağ | EVM | İlk baş ve blok saati UTC | İkinci baş ve blok saati UTC |
|---|---:|---|---|
| Fuji C-Chain | 43113 | 62106454 · 20:40:20 | 62106465 · 20:40:37 |
| Dispatch | 779672 | 34978 · 20:32:39 | 34978 · 20:32:39 |

Fuji ilerledi. Dispatch iki okumada aynı `0x872b4a8ace56f707cd9ccfcc687375d9306e23b3df44823582035bbb479694b5` hash’ini verdi. Bu kısa gözlem yeni bir Dispatch bloğunun oluştuğunu göstermedi. İki Warp kimliği Faz 7 değerleriyle eşleşti. [Resmî RPC yapılandırması](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

| Ağ ve rol | Adres | RPC doğrulaması ve kaynak |
|---|---|---|
| Fuji test USDC | `0x5425890298aed601595a70AB815c96711a31Bc65` | `decimals() = 6`, kaynak kasanın token alanı ve ICTT home `tokenAddress()` eşleşti. [Avalanche kaynak token kaydı](https://academy.avax.network/academy/avalanche-l1/native-token-bridge/01-erc20-to-native/02-create-l1) |
| Fuji ICTT home | `0xfb1EaDC07C1c32DB63615D59a22aA59935F39c08` | Kaynak kasa `config().bridge`, Dispatch remote `tokenHomeAddress()` ve test transferindeki ICTT çifti eşleşti. [ICTT home tasarımı](https://academy.avax.network/academy/avalanche-l1/erc20-bridge/02-avalanche-interchain-token-transfer/04-token-home) |
| Dispatch ICTT remote ve sarılı USDC | `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99` | Hedef kasa `config().token` ve `bridge`, havuz `asset()`, remote `tokenHomeBlockchainID()`, `isCollateralized() = true` ve `decimals() = 6`. |
| Fuji kaynak kasa | `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | Dağıtım kaydı, karşılıklı `peer()` ve `confirmedPool()`. |
| Dispatch hedef kasa | `0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce` | Dağıtım kaydı ve `config().pool`. Her iki kasada messenger `0x253b2784c75e510dD0fF1da844684a1aC0aa5fcf`. |
| Dispatch teknik ERC-4626 | `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | Dispatch dağıtım makbuzu, kaynak `confirmedPool()` ve hedef `config().pool`. Varlık ve pay hassasiyeti 6. |

### Havuz taraması ve çekim kanıtı

Dispatch blok 0–34978 aralığı, 2.000 blokluk sorgularla standart ERC-4626 `Deposit` ve sarılı USDC `Transfer` konuları üzerinden tarandı. Üç `Deposit` olayı da teknik havuzdan geldi (34964, 34970, 34977). Sarılı token 254 transfer ve sıfır adres hariç 103 farklı karşı taraf üretti. Son blokta kodu bulunan üç karşı taraf sarılı tokenın kendisi, hedef kasa ve teknik havuzdu. Teknik havuz `asset()` ile eşleşti. Token ve kasa `asset()` çağrısından değer vermedi ve dağıtım kayıtlarında sırasıyla köprü ve uygulama kasası olarak yer alıyor. Olay taraması kullanılmamış sözleşmeleri veya farklı olay şemalarını kapsamayabilir. Resmî Dispatch açıklaması ağı ICM testleri için tanımlıyor. [Avalanche Dispatch açıklaması](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

| Havuz okuması, alt birim | 34977 · 20:23:25 UTC, hedef kasada pay varken | 34978 · 20:32:39 UTC, çıkıştan sonra |
|---|---:|---:|
| `totalAssets` / `totalSupply` | 100000 / 100000 | 0 / 0 |
| Hedef kasa pay bakiyesi | 100000 | 0 |
| `previewDeposit(100000)` / `previewRedeem(100000)` | 100000 / 100000 | 100000 / 100000 |
| Hedef kasa `maxRedeem` / `maxWithdraw` | 100000 / 100000 | 0 / 0 |
| `maxDeposit` | `uint256.max` | `uint256.max` |

34978’deki sıfır çekim limiti, pozisyonu kapatılmış hedef kasanın limitidir. Aynı blokta toplam varlığın sıfır olduğu ayrıca okundu. 34977 ve gerçek çıkış makbuzu 0,1 test USDC için bire bir bozdurmayı gösteriyor. `TestnetPool` temel ERC-4626 davranışını kullanıyor. Ayrı giriş/çıkış ücreti, kilit veya kuyruk eklemiyor. Havuzun pay başına değerini artırabilecek mekanizma token bağışı. Bu koşumda gerçekleşen getiri sıfır. Ekonomik APR girişi boş. Mevcut hedef kasa sabit havuz adresine bağlı, yeni bir aday hedef kasa ve strateji bağının yeniden değerlendirilmesini gerektirir. [Havuz kodu](../contracts/src/TestnetPool.sol) · [Dispatch çıkışı](https://subnets-test.avax.network/dispatch/tx/0x78ad6a98c4898d5d0d87f46478c34820ae3023e449bc6b07ba78e85507fd77d3)

### İki alternatif L1

| Aday | Doğrulanan | Bu ürün için açık kalan |
|---|---|---|
| Fuji ↔ Echo Testnet | EVM 173750, blok 31954 (16:59:49 UTC), test gas ECH. 29955–31954 taramasında aynı ICM messenger’da üç Fuji kaynaklı `MessageExecuted`, sıfır ERC-4626 `Deposit` görüldü. | Dispatch remote adresinde kod yok. Bu Fuji tokenına bağlı kayıtlı Echo remote, uygun havuz, çekim ve iki yönlü relayer kanıtı doğrulanmadı. Üç ICM olayı yalnızca gözlenen yönde genel mesaj kanıtı. [Echo RPC](https://academy.avax.network/docs/rpcs/other/guides/issuing-api-calls) · [Fuji relayer seçenekleri](https://academy.avax.network/academy/avalanche-l1/interchain-messaging/04-icm-setup/04-relayer-setup) |
| Fuji ↔ Dexalot Testnet | EVM 432201, baş 5933534 (20:40:21 UTC), test gas ALOT. 5931544–5933543 aralığında kontrol edilen messenger’da Fuji kaynaklı `MessageExecuted` ve ERC-4626 `Deposit` görülmedi. Protokolün testnet yatırma/çekme akışı ayrı bir Portfolio mimarisi kullanıyor. | Dispatch remote adresinde kod yok. Mevcut ICTT home’a bağlı Dexalot remote, bu varlığı alan testnet OmniVault ve bu token için geri alma doğrulanmadı. OmniVault, emir defteri stratejisi ve dönemsel mutabakat ile çalışıyor. Fiat karşılığı getirisi ve ödeme günü çekimi için ayrı adaptör ve kanıt gerekir. [Dexalot testnet dağıtım kaydı](https://github.com/Dexalot/dexalot-public-chain-assets) · [Portfolio](https://docs.dexalot.com/en/contracts/Portfolio.html) · [OmniVault](https://docs.dexalot.com/en/articles/omnivaults/) |

### Karar girdileri

Örnek aynı 0,1 test USDC ve 30 günlük vade için kaynakta boşta kalma baz getirisi %0. `npm run route:economics` üç teknik turun makbuzlarını zaman ve blokla ölçüyor. Son turda izin, gidiş ve hazine çekimi giderleri sırasıyla 8869920, 83875520 ve 9824800 wei test AVAX. Havuz girişi ve çıkışla birleştirilmiş dönüş gönderimi 0,0003030555 ve 0,0005378895 DIS. Dönüş gönderimi için ayrı işlem yok. Relayer gidişte 0,001260984 DIS, dönüş tesliminde 119032960 wei test AVAX gas ödedi. Bunlar makbuz giderleri. Hazineye yansıtılacak ileri dönem relayer ücreti ayrıca doğrulanmalı. [Makbuz ve ücret tablosu](TESTNET-RUN.md#bc--hazine-çekimi-ve-mutabakat)

Üç turun gidiş teslimleri 3/3/3 saniye, dönüş teslimleri 0/1/1 saniye ve imzalar dahil toplam süreleri 523/590/658 saniye. Tarihsel ölçümlerin ileriye dönük geçerlilik süresi yok. Son havuz okuması 34978 için 20:32:39 UTC gözlemi ve 20:37:39 UTC son geçerlilik kaydı taşır. Doğrulanmış piyasa getirisi, ileriye dönük gas ve relayer teklifi, test AVAX/DIS → USDC kurları ve güncel teslim tahmini eksik. Bu veriler gelene kadar ekonomik tahsis çağrısı üretilmez.

### Fuji’de kalma için ikinci karşılaştırma · Aave V3

Aave V3 Fuji havuzu `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` aynı Fuji test USDC’yi (`0x5425890298aed601595a70AB815c96711a31Bc65`) destekliyor. Fuji blok **62106661**, **4 Aralık 2026 20:45:28 UTC**. `getReserveData` okumasında rezerv aktif, donmuş veya duraklatılmış değil. `currentLiquidityRate` **920800618511663944510437 ray** ve karşılığı **%0,092080 yıllık brüt oran**. Rezervin son durum güncellemesi 15:23:02 UTC. Bu oran test ağı rezervine ait tek bir gözlem. [Resmî adres kaydı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol) · [Rezerv verisi arayüzü](https://aave.com/docs/aave-v3/smart-contracts/pool)

USDC `balanceOf(aToken)` okuması **168,408507 test USDC** anlık rezerv nakdi ve toplam aToken arzı **188,407471** gösterdi. Hazinenin aToken bakiyesi 0. Gerçek çekim için hazine pozisyonu, yeterli rezerv likiditesi ve varsa teminat koşulları gerekir. 0,1 test USDC ve 30 gün için oran sabit varsayılarak en küçük birime aşağı yuvarlanmış brüt örnek **0,000007 test USDC**. Net karşılaştırma için Fuji’deki izin, yatırma ve çekim giderleri ayrıca ölçülmeli ve test AVAX dönüşüm kuru doğrulanmalı. Bu gözlem karar motorunun ekonomik girdilerine bağlanmadı. [Aave çekim koşulları](https://aave.com/help/supplying/withdraw-tokens)

### Üç seçenekli karşılaştırma ve gas kanıtı

`npm run route:economics` hazine cüzdanını, Fuji Aave rezervini ve Dispatch rotasını aynı 0,1 test USDC ve aynı 30 günlük vade için değerlendirir. Aave için Fuji blok **62106904**, **20:51:01 UTC**; havuz `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40`, aToken `0x9CFcc1B289E59FBe1E769f020C77315DF8473760` ve dayanak Circle test USDC doğrulandı. Rezerv aktif, duraklatılmamış, donmamış ve arz limiti 0 (sınırsız). Rezerv nakdi 168,408507 test USDC. Hazine cüzdanı 20 test USDC, Aave harcama izni ve aToken bakiyesi sıfır. Yıllık brüt faiz **%0,092080**. 30 gün için brüt örnek **7 alt birim**. [Aave resmî dağıtım kaydı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol)

Hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041` için blok 62106904’e sabitlenen canlı RPC çağrılarında Circle USDC `approve(pool,100000)` tahmini **56240 gas**. `eth_gasPrice` **160 wei**, gözlem saati **20:51:05 UTC**. İznin tahmini maliyeti **8998400 wei test AVAX**. Aynı durumdaki `supply` ve `withdraw` için gas tahmini dönmedi. Hazine izni ve aToken bakiyesi ayrı okumalarda sıfırdı. dRPC, Avalanche ve PublicNode Fuji uçları `eth_simulateV1` çağrısını desteklemedi. Bu yüzden sıralı deneme yerel Anvil kopyasında yapıldı.

Yerel Anvil `31337`, Fuji **62106924** (20:51:35 UTC) durumundan PublicNode RPC üzerinden kopyalandı. Aynı açık hazine adresi yalnızca yerel kopyada `anvil_impersonateAccount` ile kullanıldı. Aşağıdaki tahminler işlemler sırasıyla uygulanmadan hemen önce alındı. Wei sütunu gözlenen Fuji `eth_gasPrice` olan 160 wei ile çarpılmıştır.

| Yerel adım | Hedef | Gas tahmini | Yerel gerçekleşen gas | Tahmin × 160 wei |
|---|---|---:|---:|---:|
| İzin, 100000 alt birim | Circle Fuji USDC | 55819 | 55437 | 8931040 |
| `supply`, 100000 alt birim | Aave Fuji Pool | 218077 | 207504 | 34892320 |
| `withdraw`, 100000 alt birim | Aave Fuji Pool | 184629 | 175423 | 29540640 |

Toplam yerel tahmin **458525 gas**, fiyat gözlemiyle **73364000 wei test AVAX**. Yerel cüzdan 20 → 19,9 → 20 test USDC, aToken bakiyesi 0 → 100000 → 0 oldu. İlk yerel denemede çekim tahmini doğrudan gas limiti olarak kullanıldığında işlem geri döndü. Ayrı tamponlu yerel koşum üç adımı tamamladı. Bu ölçümler zincirde ücret harcamadı. Karar motoruna canlı masraf teklifi olarak girmiyorlar.

| Seçenek | Brüt getiri | Net getiri | Kullanılabilirlik ve karar |
|---|---:|---:|---|
| Cüzdanda tut | 0 | 0 | Anında kullanılabilir, doğrulanan kaynak seçeneği. |
| Aave Fuji | 0,000007 test USDC, oran sabitken tam 30 günlük örnek | Veri yetersiz | Canlı yatırma/çekim tahmini, test AVAX kuru ve işlem süre bütçesi eksik. |
| Dispatch’e taşı | Veri yetersiz | Veri yetersiz | Uygun getiri havuzu, ileri dönem masraf/kurlar ve güncel dönüş süresi eksik. |

`comparison` çıktısı bilinen sıfırları ve eksik değerleri ayrı tutar. Hedef avantajı hesaplanabildiğinde zamanında kullanılabilir ve neti en yüksek doğrulanmış kaynak seçeneğinden çıkarılır. Bu okumada hedef avantajı `null`, karar `veri yetersiz`, `calls: null`. Dispatch başı `34978` (20:32:39 UTC) kaldı. Son doğrulanan taramadan sonra yeni olay aralığı oluşmadı. Resmî kaynaklarda yeni uyumlu havuz adayı görülmedi. Echo ve Dexalot için önceki tarama kanıtı geçerli. [Dispatch RPC kaynağı](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

### Ekonomik rota yeniden kontrolü · 5 Aralık 2026

| Türkiye saati | Fuji son blok | Dispatch son blok | Sonuç |
|---|---:|---:|---|
| 01:12:55 | 62110391 | 34978 | Fuji bloğu güncel. Dispatch son blok zamanı 4 Aralık 23:32:39 TSİ. |
| 01:14:09 | 62110451 | 34978 | Fuji ilerledi. Dispatch RPC cevap verdi ve aynı bloğu döndürdü. |

Dispatch ERC-4626 teknik havuzunun dayanağı sarılı test USDC ile eşleşti. 100000 alt birime `previewDeposit` 100000 pay döndürdü. Hedef kasanın `maxWithdraw` değeri 0. Rapor bunu zincirden okunan teknik havuz kanıtı olarak saklar. Yeni blok gözlenmediği için daha önce taranan olay aralığının üzerine yeni aralık eklenemedi. Resmî Dispatch tanımı ICM uygulamalarını sınamak için test ağı gösteriyor. Protokol taramasında bağımsız uyumlu bir strateji doğrulanmadı. [Dispatch RPC kaynağı](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

İlk sorguda `eth_gasPrice` Fuji için 160 wei/gas test AVAX ve Dispatch için 1500000000 wei/gas DIS döndürdü. Makbuzlar gas kullanımını, fiilî ücreti ve ödeyeni ayrı kaydediyor. Üç geçmiş turda gidiş 3/3/3, dönüş 0/1/1 saniyeydi. İki zincir için güncel gas fiyatı alındı. Aşama başına güncel gas tahmini, geçerli relayer hizmet teklifi, test AVAX ve DIS için doğrulanmış test USDC kuru ve ileriye dönük teslim tahmini açık. Mevcut rota çağrılarında ICM teşvik alanı sıfır. Relayer’ın makbuzda ödediği ağ gas’ı ayrı tutuluyor. [ICTT ücret modeli](https://build.avax.network/docs/cross-chain/interchain-token-transfer/overview) · [Önceki makbuzlar](TESTNET-RUN.md)

`npm run route:economics` bir ağ veya makbuz yanıt vermediğinde kullanılabilir diğer ağ verilerini, RPC hata tipini, gas gözlemini ve güncellik durumunu döndürür. Ekonomik karar `veri yetersiz`, işlem çağrısı `null`. Yeni test ağı turu için ilerleyen bir Dispatch erişimi ve ekip denetimli teslimat penceresi gerekiyor.

### Protokol kayıtlarının takibi

Son RPC takibinde Dispatch aynı `34978` başını verdi. Önceki taramaya eklenebilecek blok aralığı yok. Euler’in herkese açık `is-known` kaydı Dispatch `779672` için HTTP 400, kontrol olarak Avalanche C-Chain `43114` için HTTP 200 ve 39 kayıtlı havuz döndürdü. Bu sonuç Euler kaydının Dispatch için aday sağlamadığını gösterir. Morpho’nun incelenen resmî adres listesinde Dispatch kaydı bulunmadı. BENQI’nin Avalanche Ecosystem Markets belgesi eski izole pazarların kapatıldığını bildiriyor. Bu kaynaklardan mevcut sarılı test USDC için doğrulanabilir bir Dispatch havuzu çıkmadı. [Euler havuz kayıtları](https://docs.euler.finance/build/data-querying/perspectives/) · [Morpho adresleri](https://docs.morpho.org/developers/contracts/addresses/) · [BENQI pazar kaydı](https://docs.benqi.fi/resources/contracts/isolated-markets-avalanche-ecosystem-markets)

5 Aralık 2026 Türkiye saatiyle yapılan ek kontrolde Dispatch yine `34978` bloğunu döndürdü. Suzaku Fuji kasası `0x85F212C69f0C567011E1eCFf956dCc0014754A2c`, Fuji blok **62107367**'de `collateral()` çağrısıyla `0x59fbBa1845690Fb202d69a77CFEc5564df12D3DE` döndürdü. Resmî dağıtım kaydı bu adresi deneme sAVAX teminatı olarak tanımlıyor. Dexalot tarafında belgelenen Suzaku kasası ALOT’a bağlı. İki varlık da AWIS test USDC’siyle eşleşmiyor. VIA Labs’in belgelenen Proto-USD ürünü zincirler arası varlık taşıma sağlar. AWIS varlığını kabul eden getiri havuzu bu kaynakta doğrulanamadı. [Suzaku dağıtımları](https://docs.suzaku.network/suzaku-protocol/deployments) · [VIA Labs entegrasyon kaydı](https://docs.avax.network/integrations/vialabs)

### Havuz araması · Beam ve Aave ters rota adayı

**Beam Testnet.** Resmî kayıttaki `0xA9EA3e595E5b8D0fF3aa4fA3A488ee44d39E357a` havuzu, EVM `13337` blok **2534599**'da Beam USDC `0x007Fdc86FD12924C9116025C7F594843087397E3` ile WBEAM `0xF65B6f9c94187276C7d91F4F74134751d248bFeA` eşleşmesini ve pozitif iki rezervi döndürdü. Bu iki varlıklı Uniswap V2 çifti. `asset()` ve Beam USDC’nin AWIS ICTT home kimliği çağrıları geri döndü. AWIS’in Dispatch temsil adresinde Beam’de kod yok, 2534100–2534599 taramasında ERC-4626 `Deposit` bulunmadı. Dispatch de yine 34978 bloğundaydı. [Beam resmî dağıtım kaydı](https://github.com/BuildOnBeam/beam-subnet) · [Beam Testnet RPC](https://docs.onbeam.com/chain/get-started/rpc)

**Dispatch → Fuji Aave V3 → Dispatch.** Hazine ve strateji ağlarının rolleri değiştirilirse Aave V3 Fuji `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` hedef havuz adayı. Aynı Circle test USDC ile gerçek yatırma ve çekim makbuzları var. Fuji blok **62107830**'da mevcut ICTT home, Dispatch remote için `transferredBalances` **29319996** alt birim döndürdü. Bu okuma tek başına yeni üst seviye kasa rotasının uçtan uca kabulü sayılmaz. [Aave test makbuzları](TESTNET-RUN.md#aave-v3-fuji--hazine-yatırma-ve-çekme-testi)

Fuji’de Aave’nin resmî StataTokenFactory adresi `0xc344A904BFd1E11AD58a18847940637C35f28ce4`. `POOL()` Aave V3 Fuji havuzuyla eşleşti, `getStataToken(USDC)` kayıtlı bir ERC-4626 adaptörü göstermedi. Blok **62107844**'te hazine göndereniyle `createStataTokens([USDC])` salt okunur simülasyonu geçti. Gas tahmini **893245**. Ters rota, bu adaptörün dağıtım onayını, Dispatch’e kaynak kasa, Fuji’ye hedef kasa kurulmasını ve iki yönlü yeni kabul koşumunu gerektirir. Mevcut Fuji kaynaklı ürün rotası için uyumlu Dispatch havuzu hâlâ doğrulanmadı. [Aave StataTokenFactory arayüzü](https://aave.com/docs/aave-v3/smart-contracts/tokenization)

### Test ağı teknik kontrolü · 5 Aralık 2026

| Ağ | Blok | Blok zamanı TSİ | Mevcut Dispatch sarılı test USDC adresi |
|---|---:|---|---|
| Fuji | 62111126 | 01:31:13 | Kaynak Circle test USDC |
| Dispatch | 34978 | 4 Aralık 23:32:39 | Kod var, yeni blok gözlenmedi |
| Echo | 31954 | 4 Aralık 19:59:49 | Kod yok, yeni blok gözlenmedi |
| Dexalot | 5934193 | 01:31:13 | Kod yok, ağ ilerliyor |

Dexalot’ta aynı adresin boş olması farklı bir ICTT remote adayını dışlamaz. Doğrulanmış remote ve havuz eşleşmesi bulunmadı. Dexalot OmniVault, işlem çiftine ait varlıklarla çalışan Portfolio tabanlı ayrı bir entegrasyondur. Mevcut AWIS stratejisi için yeni adaptör ve çekim kanıtı gerekir. [Dexalot Portfolio](https://docs.dexalot.com/en/contracts/Portfolio.html) · [Dexalot OmniVault](https://docs.dexalot.com/en/articles/omnivaults/) · [ICTT remote kayıt modeli](https://github.com/ava-labs/avalanche-interchain-token-transfer/blob/main/contracts/README.md)

`npm run route:economics -- --candidate=<havuz-adresi>` verilen Dispatch ERC-4626 adayının varlığını, ondalıklarını, toplam varlığını, yatırma limitini, pay önizlemesini ve pozisyon sahibine özel çekim limitini aynı blokta gösterir. `--candidate-holder=<açık-adres>` kullanılırsa çekim limiti o sahibin paylarına göre okunur. Adayın kayıtlı teknik havuz olup olmadığı ayrı işaretlidir. Bu testte teknik havuz 100000 pay gösterdi. Toplam varlık ve hedef kasanın çekim limiti sıfırdı. Bağımsız getiri ve likidite kabulü açık.

Fuji blok 62111129’da 0,1 test USDC kasa izni `eth_estimateGas` ile 56.240 gas ölçüldü. 160 wei/gas fiyatıyla tahmin 8.998.400 wei test AVAX. Sorgu ve geçerlilik zamanı `readiness.approvalEstimate` alanında yer alır. Diğer adımlar için doğrulanmış makbuz kullanımı var. Güncel aşama tahminleri, ileri dönem relayer ücreti, test AVAX/DIS dönüşüm kuru ve teslim tahmini bekleniyor. Karar `veri yetersiz`, çağrı `null`. Canlı ana ağ USDT fiyatları bu test rotasının kur girdileriyle birleştirilmez.

Operatör, son blok yaşı 300 saniyeye ulaştığında yeni teknik tahsisi durdurur. Daha önce yayınlanmış işlem ve pozisyon kimliği aynı kayıtla izlenir. Mevcut test dağıtımında ICM komutu ve ICTT transferi için teslimat listeleri açık. Kontrollü bir test turu için iki mesaj türünü kapsayan ekip denetimli teslimat penceresi ve blok üreten hedef gerekir. [ICM relayer izin listesi](https://docs.avax.network/academy/avalanche-l1/interchain-messaging/06-relayer-deep-dive/02-restricting-relayers)

### Ekonomik rota kabul kontrolü · 5 Aralık 2026

İki salt okunur kontrol Türkiye saatiyle yaklaşık 02:00:34 ve 02:00:59’da yapıldı.

| Ağ | EVM kimliği | İlk → son yükseklik | Son blok zamanı (TSİ) | Son blok yaşı |
|---|---:|---:|---|---:|
| Fuji | 43113 | 62112406 → 62112426 | 02:00:57 | 1 sn |
| Dispatch | 779672 | 34978 → 34978 | 4 Aralık 23:32:39 | 8899 sn |
| Echo | 173750 | 31954 → 31954 | 4 Aralık 19:59:49 | 21669 sn |
| Dexalot | 432201 | 5934367 → 5934369 | 02:00:54 | 4 sn |

Fuji için Avalanche RPC ve PublicNode iki kontrolde de aynı baş ve hash’i döndürdü. Dispatch RPC iki kontrolde de `0x872b4a8ace56f707cd9ccfcc687375d9306e23b3df44823582035bbb479694b5` döndürdü. Routescan vekil API’si ağ desteği vermedi. Snowtrace ve Avascan sayfaları HTTP 403 döndürdü. Dispatch için bağımsız güncel baş teyidi alınamadı. [Avalanche Fuji RPC](https://docs.avax.network/docs/primary-network) · [Dispatch RPC](https://build.avax.network/academy/blockchain/solidity-foundry/03-smart-contracts/03-foundry-quickstart)

**Dispatch adayı.** Sözleşme `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374`, blok 34978. Dayanak `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99`, 6 ondalık. `previewDeposit(100000)` 100000 pay, `previewRedeem(100000)` 100000 alt birim, `maxDeposit` sınırsız. Test havuzunda toplam varlık ve hedef kasanın payı sıfır. Pay sahibi çekim sonucu `null` olarak kaydedildi. Sponsor aktarımı yalnız teknik test havuzunun pay fiyatını etkiler. Resmî ağ ve protokol kayıtlarında uyumlu bağımsız strateji doğrulanmadı. [Test havuzu](../contracts/src/TestnetPool.sol) · [Euler havuz veri kaydı](https://docs.euler.finance/build/data-querying/subgraphs/)

**Alternatifler.** Dexalot ilerliyor. Belgelenen OmniVault işlem çifti ve Portfolio modeli için yeni entegrasyon ve uyumlu test varlığı ile çekim kanıtı gerekir. Echo aynı eski blokta kaldı. Ters Dispatch → Fuji Aave rotasında Fuji blok 62112426’da Aave havuzu ve 6 ondalıklı test USDC eşleşti. ICTT home, mevcut Dispatch remote için 29,319996 test USDC kayıtlı tutar döndürdü. `getStataToken(USDC)` sıfır adres döndürdü. Ters yön, ilerleyen Dispatch, yeni rol dağılımıyla iki kasa, doğrulanmış Aave adaptörü, iki yönlü ICTT ve relayer kabulü gerektirir. Rota değişikliği kapsamında sözleşme yayınlanmadı. [Dexalot OmniVault](https://docs.dexalot.com/en/articles/omnivaults/) · [Aave Fuji kayıtları](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol) · [Aave StataToken](https://aave.com/docs/aave-v3/smart-contracts/tokenization)

**Ekonomik karşılaştırma.** 0,1 test USDC ve 30 gün için cüzdan neti 0. Fuji blok 62112476’da Aave anlık rezerv likiditesi 168,478525 test USDC ve tam vade brüt örneği 7 alt birim oldu. Aave için gerekli güncel gas, kur ve işlem süre bütçesi tam olmadığı için net `null`. Dispatch için güncel getiri, likidite, test varlık kurları, relayer hizmet teklifi ve teslim tahmini açık. Sonuç `veri yetersiz`, `calls: null`. [Maliyet ve makbuz kayıtları](TESTNET-RUN.md#kontrollü-teslimat-ön-kontrolü--5-aralık-2026)

Avalanche Data API’de mevcut Dispatch sarılı test USDC’nin indeksli transferleri ve RPC’de son 400 bloktaki ERC-4626 yatırma olayları tarandı. Eşleşen tek sözleşme mevcut teknik havuz. Fuji’de Aave V3 bağımsız rezervi güncel blokta tekrar doğrulandı ve alternatif olarak havuz kataloğunda kayıtlı. Ekonomik Dispatch havuz adresi boş. [Tarama kapsamı ve aday adresi](POOLS.md#dispatch-sarılı-test-usdc-taraması)

### Aave Fuji hedefli ters rota ön kontrolü

`npm run route:fuji-target` seçeneği Dispatch → Fuji Aave → Dispatch taslağını ayrı ve salt okunur değerlendirir. Mevcut Fuji → Dispatch yapılandırması kullanımdadır. Komut iki ağın EVM ve Warp kimliğini, ICTT home/remote eşleşmesini, Dispatch hazine token bakiyesini, Fuji home kayıtlı tutarını ve Aave fabrika kaydını okur. Kayıtlı bir adaptör varsa dayanağını ve yatırma/bozdurma önizlemelerini aynı Fuji bloğunda doğrular. Ters rota için imzalanabilir çağrı üretmez.

5 Aralık 2026 **02:13 TSİ** ölçümünde Fuji **62112948**, Dispatch **34978**. İki ağdaki Warp ve token home değerleri eşleşti. Fuji home sözleşmesinin Dispatch remote için kayıtlı toplamı **29,319996 test USDC**. Dispatch’te bu hazine adresinin sarılı test USDC bakiyesi **0**. Aave fabrika kaydında USDC StataToken adresi sıfır. Oluşturma çağrısı salt okunur simülasyonda adres hesapladı. [Avalanche ICTT](https://github.com/ava-labs/avalanche-interchain-token-transfer/blob/main/contracts/README.md) · [Aave StataTokenFactory](https://aave.com/docs/aave-v3/smart-contracts/tokenization)

**Yerel Fuji kopyası.** Anvil zinciri 31337, Fuji blok **62112770** üzerinden çatallandı. Adaptör oluşturuldu ve yerel hazine hesabıyla **100000 USDC alt birimi** yatırıldı. **91350 pay alt birimi** alındı. Önizleme ve gerçekleşen tam bozdurma **99999 USDC alt birimi**. Hazine bakiyesi **20000000 → 19999999** ve son pay bakiyesi sıfır. Ters rotanın `minShares` ve dönüş asgari tutarı güncel havuz önizlemelerinden türetilmelidir. Mevcut teknik turdaki bire bir eşik bu örnekte yatırmayı ve çekimi engeller. Yerel yatırma hash’i `0xf537b92f47392dea8180aadcc6dad35f8740ac3763db2defb5a078c6d238fbc7`, yerel bozdurma hash’i `0x10d6bc57a935f52fe544e7885b58c29e09f995c66edac6784d8567a0792d4a0e`.

Devam sırası, ilerleyen Dispatch kaynağını doğrulamak, hazineye test tokenı ulaşmasını sağlamak, ardından Fuji’deki kayıtlı adaptörü doğrulamak veya oluşturmak ve ters yönde ayrı iki kasayı bağlamaktır. Ters akışın ekonomik modeli gidiş ve son çekimi DIS, havuz adımlarını AVAX cinsinden değerlendirmelidir. İki yönde test dönüşü gözlenene kadar kabul açık.
## Ekonomik teklif için veri kontrolü

Test ağı paneli Fuji Aave test USDC arz oranını ve rezerv nakdini aynı bloktan okur. Aave Fuji kaynak ağ referansıdır. Varsayılan karşılaştırma cüzdanda faizsiz test USDC tutmaktır. Dispatch tarafında panel son blok durumunu ve yalnızca hedef kasanın mevcut payları için `maxWithdraw(kasa)` değerini gösterir. Bu değer havuzun genel likiditesi veya yeni pozisyonun gelecekteki çekim limiti değildir.

5 Aralık 2026 kontrolünde Fuji Aave APR yaklaşık %0,092298 ve rezerv nakdi 168,385158 test USDC idi (Fuji blok 62142113). `npm run route:fuji-target` ile ters rota yeniden kontrol edildi. Fuji blok 62142141’de StataToken fabrika çağrısı simülasyonda başarılıydı, zincirde kayıtlı adaptör yoktu. Dispatch kaynak okuması HTTP hatası verdi. Bunlar test ağı kanıtı ve simülasyon olarak ayrı kaydedilir.

Ekonomik teklif için test rotasıyla uyumlu hedef havuz, doğrulanmış APR ve çekim koşulları, yürütme gas tahminleri ve relayer ücretleri, gerçek test varlığı dönüşümleri ve iki yönlü teslim tahmini gerekir. Hedef havuz doğrulanırsa `npm run route:economics -- --candidate=<havuz-adresi> --candidate-holder=<kasa-adresi>` ile aynı blokta teknik uygunluk kontrol edilir. Teklif öncesinde kasanın aday havuza bağlanabileceği dağıtım ve rota ayrıca doğrulanır.
