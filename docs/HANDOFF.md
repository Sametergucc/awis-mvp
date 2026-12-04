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

## Faz 11 · Veri ve karar motoru

**Veri katmanı ve yerel kabul tamamlandı.** `npm run route:economics` rota ve token kimliklerini, havuzun çekilebilir tutarını ve 0,1 test USDC için pay önizlemesini RPC üzerinden okur. İki test koşumunun makbuzlarını gas ödeyen adrese, ağa, bloka ve zamana göre kaydeder. Sonuç JSON olarak alınabilir. `FUJI_RPC_URL` ve `DISPATCH_RPC_URL` salt okunur uçları değiştirmek için kullanılır.

Dispatch blok **34973**, 4 Aralık 2026 **16:59:57 UTC**, hash `0x2bc82689d9f53d12c8ffef816629efdc9a9de82a7de5d7c2626185d0a17d3d2a`. Standart ERC-4626 `Deposit` olayları 0–34973 aralığında tarandı. İki olayın yayıcısı da kendi test havuzumuzdu. Bu tarama henüz kullanılmamış veya başka arayüz kullanan havuzları kapsamaz. Resmî Dispatch tanımı ve sarılı test USDC adresine yönelik kaynak taraması da bağımsız bir getiri stratejisi göstermedi. [Dispatch ağ tanımı](https://build.avax.network/docs/tooling/avalanche-sdk/interchain/chains) · [Dispatch blok kaydı](https://subnets-test.avax.network/dispatch/block/34973)

Havuzun `asset()` değeri Dispatch sarılı test USDC `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99` ile eşleşti. Token her iki ağda 6 ondalıklı. `totalAssets=0`, `maxWithdraw(hedef kasa)=0` ve `previewDeposit(100000)=100000` ölçüldü. Kaynakta cüzdanda boşta duran tutar için baz getiri %0. Mevcut havuzun kazanç senaryosu sponsor transferine bağlı olduğundan piyasa oranı alanı boş. Hesap için aynı varlığı kabul eden, çekilebilir bakiyesi ve getiri yöntemi zincir veya protokol kaydıyla doğrulanabilen bir havuz gerekiyor. Yeni havuz için mevcut hedef kasanın sabit havuz bağlantısı tekrar değerlendirilmelidir. [Test havuzu sözleşmesi](../contracts/src/TestnetPool.sol)

| Adım | Ödeyen | Manuel koşum gas | Operatör koşumu gas |
| --- | --- | ---: | ---: |
| USDC izni | Hazine | 8.869.920 wei test AVAX | 8.869.920 wei test AVAX |
| Fuji gidişi | Hazine veya operatör | 78.189.760 wei test AVAX | 81.409.920 wei test AVAX |
| Dispatch komut teslimi | Relayer | 0,0005142195 DIS | 0,0005142195 DIS |
| Dispatch token teslimi | Relayer | 0,0007188105 DIS | 0,0007188105 DIS |
| Havuz girişi | Hazine | 0,0003030555 DIS | 0,0003030555 DIS |
| Havuz çıkışı ve dönüş gönderimi | Hazine | 0,0005378895 DIS | 0,0005378895 DIS |
| Fuji dönüş teslimi | Relayer | 119.032.960 wei test AVAX | 119.032.960 wei test AVAX |
| Hazineye çekim | Hazine | 9.824.800 wei test AVAX | 9.824.800 wei test AVAX |

Her ikisinde gidiş komut ve token teslimine **3 saniye** sürdü. Dönüş teslimi blok zamanı farkıyla **0 ve 1 saniye**, gidişten son çekime kadar süre **523 ve 590 saniye**. Sıfır iki bloğun aynı saniyede kaydedildiği anlamına gelir. Bunlar iki gözlem ve ileri dönem süre tahmini açık. Çıkış ile dönüş gönderimi aynı Dispatch makbuzunda bulunduğundan gas bir kez sayılır. Sözleşme aracı mesaj ücretini sıfır gönderir, relayer'ın ödediği gas makbuzları hazineye kesilen ücret olarak yazılmaz. [Manuel makbuzlar](TESTNET-RUN.md) · [Operatör makbuzları](MVP-ACCEPTANCE.md) · [Gönderim sözleşmesi](../contracts/src/AsyncRoute.sol)

`services/economic-route.ts` her ekonomik girdide kaynak, gözlem zamanı, tür ve ayrı son geçerlilik arar. Canlı likidite okumaları için 300 saniyelik geçerlilik seçildi. Geçmiş makbuzlar ve teslim süreleri geçmiş veri olarak saklanır. Her aşama için gas ve ayrıca iki yönün varsa hazineye kesilen relayer ücreti ayrı girilir. Ortak işlemde ikinci aşamaya açıkça ek gas sıfır girilir. Pozitif AVAX ve DIS maliyetleri kendi kurlarından USDC alt birimine yukarı yuvarlanır. Güncel test varlıklarına uygun kur ve ekonomik getiri kaynağı bulunmadığı için gerçek rota sonucu **veri yetersiz**, tahsis çağrısı boş. [Circle testnet varlıkları](https://developers.circle.com/stablecoins/usdc-contract-addresses)

## Faz 12 · Sürekli yürütme

Sürekli operatör ayrı bir şifreli test anahtarıyla işlem simüle eder, işlem hash'ini yayın öncesi kaydeder ve makbuz ile Dispatch teslimatını takip eder. Ağ, kasa adresleri, köprü eşleri, token ve havuz zincirden doğrulanır. Yeni tahsiste politika, rezerv, anapara limiti, izin, gas ve teklif güncelliği kontrol edilir. Hedef yatırım aynı pozisyona ait komut ve token teslimatı eşleşince başlar. [Çalıştırma adımları](../README.md)

Yerel kabulde Fuji ve Dispatch rolleri aynı Anvil üzerinde simüle edildi. Ayrı şifreli operatör bir tahsis yayınladı, makbuz oluşmadan yeni Node süreci aynı hash'i buldu. Teslimat sonrası başka bir süreç aynı pozisyonu havuza yatırdı. Tek `Automated` olayı oluştu. Eski ve pahalı veri, mevcut anaparayla limit aşımı ve politika iptali yeni gönderim üretmedi. İptal sonrası hazine çekimi çalıştı ve açık anapara sıfıra indi. Yerel işlem örneği `0xaf2934207a6d1d7e8eebce893cdecf7b672f4327f9bc1523a917e06f0f518057`.

## Faz 13 · Güncel kabul ve devir

Manuel A senaryosunun mevcut Fuji ve Dispatch makbuzları aynı pozisyon üzerinden yeniden doğrulandı. Tarihsel Fuji bakiyesi 20 → 19,9 → 20 test USDC. Faz 12 operatörünün yerel B kabulünde hem kaynak makbuzu öncesi hem kaynak makbuzu çıktıktan sonra hedef teslimatı bekletilerek aynı tahsis takip edildi. Hedefte tek yatırım, iptal sonrası hazine çekimi ve 0 açık anapara doğrulandı. C için eski veri, ücret, limit ve iptal testleri operatör nonce'u ile `Automated` sayısını değiştirmedi. `npm test` üretim derlemesi, 8 Node ve 10 Foundry testiyle geçti. [Kabul ve yerel makbuzlar](MVP-ACCEPTANCE.md#faz-13--kabul-durumu-4-aralık-2026)

Test ağı ön kontrolünde Fuji `62104754`, Dispatch `34973` okundu. Fuji `eth_call` mevcut sürüm için `stale`, farklı sürüm için `policy` döndürdü. B/C'nin sürekli operatörle test ağı kabulü açık. Önceki Account 2 turu, cüzdan imzalı teknik deneme kaydı olarak duruyor. [A makbuzları ve salt okunur kontroller](TESTNET-RUN.md#faz-13--makbuzların-yeniden-doğrulanması)

### Test ağında açık bağımlılıklar

1. Ayrı yerel test imzalayıcısı hazır, açık adresi `0xf397da69778A49319DE0FC07993f958fC0f26142`. İlk gereken işlem Dispatch Testnet'te bu adrese 0,01 DIS gönderip makbuz ve yeni blok görmek. Ardından aynı adresi Fuji'de test AVAX ile fonlayın. Son RPC okumalarında Dispatch aynı blokta kaldı. [Fonlama ve blok kanıtı](TESTNET-RUN.md#sürekli-operatör--ikinci-test-ağı-ön-kontrolü)
2. Fonlama ve Dispatch blok ilerlemesi doğrulanınca `node --experimental-strip-types services/testnet-operator.ts --review --operator=<açık-adres>` ile yeni istekleri oluşturun. Hazine sınırlı politikayı ve 0,1 test USDC iznini imzalar. Yeni sürümle önce `--inspect-fixture` altında normal, eski ve pahalı veriyi kontrol edin. Ardından `--once --execute` ile ilk tahsisi bir kez yayınlayın ve aynı journal ile sürekli modu başlatın. Kaynak makbuzu ve hedef teslimatı arasında yeniden başlatma görülemiyorsa zamanlama kabulü açık kalır. İptali açık pozisyonla ve hazine çekimiyle kaydedin.
3. Ekonomik yürütme için bağımsız havuz getirisi ve çekilebilir likidite, doğrulanmış gas tahminleri, relayer ücret beyanı, uygun kur ve güncel teslim tahmini bekleniyor.

## Kanıtın kapsamı

Yerelde manuel ve otomatik tahsis, iptal, eski veri, masraf, limit, süreç yeniden başlatma ve çift tahsisin engellenmesi çalıştı. A/B/C yerel Anvil üzerinde ayrıca çalıştırıldı. Yerel makbuzlar MVP-ACCEPTANCE.md içinde açıkça etiketlidir.

Test ağında manuel ve cüzdanla imzalanan teknik operatör gidiş-dönüşleri doğrulandı. Fuji blok 62090153'te politika sürümü 1 oluşturuldu. Kullanılmış teklif, limit aşımı ve eski veri Fuji üzerinde imzasız çağrıda reddedildi.

## Başka bilgisayarda devam

Node 22.15.1, npm 10.9.2 ve Foundry 1.5.1 kullanın. npm ci ve npm test çalıştırın. npm run dev sonrasında ?testnet görünümünü açın. Salt okunur operatör denetimi için node --experimental-strip-types services/operator.ts --testnet çalıştırın.

.phase8/journal.json ve next.json yerel koşum dosyalarıdır ve Git'e dahil değildir. Yeni bilgisayarda eski journal olmadan phase8 komutuyla dağıtımları sıfırdan başlatmayın. Önce bu dosyadaki adreslerle zincir durumunu okuyup panel akışından devam edin. Derlenen artefact'lar forge build --root contracts ile üretilir.

## GitHub CI erişimi
İlk push sırasında GitHub OAuth oturumu workflow yetkisine sahip değildi. CI tanımı .github/workflows/ci.yml.disabled olarak saklanıyor. Yetki sağlanınca dosya ci.yml adına çevrilip commit/push yapılmalı. GitHub Actions henüz çalıştırılmadı.
