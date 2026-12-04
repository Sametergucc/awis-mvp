# Nerede kaldık ve sıradaki adım

Son durum 4 Aralık 2026. **Fuji–Dispatch manuel ve sürekli operatörlü teknik turlar tamamlandı.** Her turda 0,1 test USDC havuzdan Fuji'deki hazine cüzdanına döndü. Sürekli operatör turu ardından hazine bakiyesi 20 test USDC, açık anapara sıfır ve politika sürümü 3 iptal edilmiş durumda. [Test ağı makbuzları](TESTNET-RUN.md)

## Sıradaki adım

**Dispatch’te veri veya havuz bekleniyor.** Blok 0–34978 taramasında mevcut sarılı test USDC’yi kabul eden yalnızca teknik havuz doğrulandı. Echo ve Dexalot’ta AWIS varlığı için çalışır bir ekonomik rota doğrulanamadı. Bir sonraki adım, uyumlu bir protokolden havuz adresi ve çekim kanıtı almak. Ardından test varlığı maliyet kurları, ileri dönem relayer teklifi ve teslim tahmini doğrulanmalı. [Havuz araştırması ve alternatifler](ROUTE.md#ekonomik-rota--4-aralık-2026-salt-okunur-fizibilite)

`npm run route:economics` 0,1 test USDC ve 30 gün için cüzdan, Aave Fuji ve Dispatch seçeneklerini üretir. Cüzdanın neti 0, Aave ve Dispatch netleri `null`. Kaynak Aave rezervi ve izin maliyeti doğrulandı. Aave için ileriye dönük işlem süre bütçesi, tamamlanmış gas tahminleri ve test AVAX kuru, Dispatch için bunlara ek olarak uyumlu havuz ve relayer verisi gerekiyor. Yeni bir L1’e geçiş adres, likidite ve geri dönüş doğrulamasından sonra karara bağlanmalı. [Üç seçenek ve gas kayıtları](ROUTE.md#üç-seçenekli-karşılaştırma-ve-gas-kanıtı)

Fuji’de kaynak seçeneği için gerçek Aave turu tamamlandı. Hazine 0,1 test USDC yatırdı ve tamamını geri çekti. `aaveHistory` izin, yatırma ve çekim makbuzlarını ve 71730240 wei test AVAX harcamasını gösterir. Hazine bakiyesi yeniden 20 test USDC, aToken ve izin 0. Bu kısa turun gas makbuzları ileri dönem maliyet tahminine veya 30 günlük getiri kanıtına dönüşmez. [Fuji Aave makbuzları](TESTNET-RUN.md#aave-v3-fuji--hazine-yatırma-ve-çekme-testi)

### Frontend hariç kapanış sırası

1. **Hedef rotayı doğrula.** Hedef ağ, havuz, dayanak test tokenı ve çekim kanıtı aynı aday için eşleşmeli. Dispatch için aday bulunamazsa ayrı L1 veya salt okunur ekonomik demo kapsamı için ürün kararı alınmalı.
2. **Ekonomik girdileri tamamla.** Aynı tutar ve ödeme tarihi için işlem gas tahminleri, test varlığı kurları, relayer ücreti, çekilebilir likidite ve teslim süresi güncel kaynaklardan okunmalı.
3. **Ekonomik akışın kabulünü yap.** Önce üç seçenekli salt okunur karar, ardından yetki ve pozitif net avantaj varsa seçilen test rotasında uçtan uca koşum. Fon dönüşü, maliyet ve net sonuç aynı pozisyonda uzlaştırılmalı.
4. **Son teknik kabulü ve teslimi kapat.** Test ağında hedef teslimatından önce yeniden başlatmayı ayrı koşumda doğrula. Sonuçları kabul dokümanlarına, test özetine ve GitHub’a ekle.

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

Sürekli operatör `0xf397da69778A49319DE0FC07993f958fC0f26142`, sürüm 2 ile Fuji blok 62105739'da tahsis yaptı ve Dispatch blok 34977'de aynı pozisyonu havuza yatırdı. Yeni süreç aynı teklif, tahsis ve pozisyonu buldu. Hazine Fuji blok 62106067'de politikayı iptal etti. Yeni tahsis kontrolleri reddedildi, pozisyon izlenebildi ve hazine Fuji blok 62106207'de 0,1 test USDC çekti. Eski Account 2 makbuzları ayrı tarihsel cüzdan imzalı teknik denemeye aittir. [B/C canlı makbuzları ve ücretler](TESTNET-RUN.md#bc--hazine-çekimi-ve-mutabakat)

### Test ağında açık bağımlılıklar

1. Ekonomik yürütme için bağımsız havuz getirisi ve çekilebilir likidite, doğrulanmış gas tahminleri, relayer ücret beyanı, uygun kur ve güncel teslim tahmini bekleniyor. Son kontrol `veri yetersiz`, `calls: null` döndürdü.
2. Teslimat öncesi yeniden başlatmanın test ağı kabulü açık. Ayrı test turu onaylanırsa yeni politika ve teklif kimliğiyle tek tahsisi başlatın. Bir salt okunur izleyici kaynak makbuzunu ve hedef pozisyonu zaman damgasıyla kaydetsin. Kaynak makbuzu görülünce süreci durdurup aynı journal ile başlatın. İlk okumada hedef henüz boşsa aynı teklif, hash ve pozisyonu kaydedin. Sonraki bloklarda tek `Automated`, tek `Invested`, son çekim ve sıfır açık anaparayı doğrulayın. Relayer önce teslim ederse gözlemi yazın ve yeni tahsis başlatmadan kabulü açık bırakın. Gecikme kontrolü gerekiyorsa yalnızca ekibin denetimindeki ayrı test relayer'ını kullanın.

## Kanıtın kapsamı

Yerelde manuel ve otomatik tahsis, iptal, eski veri, masraf, limit, süreç yeniden başlatma ve çift tahsisin engellenmesi çalıştı. A/B/C yerel Anvil üzerinde ayrıca çalıştırıldı. Yerel makbuzlar MVP-ACCEPTANCE.md içinde açıkça etiketlidir.

Test ağında manuel tur ile cüzdan imzalı ve şifreli operatörlü iki ayrı teknik tur doğrulandı. C için eski veri ve yüksek masraf salt okunur servis çıktıları, limit aşımı ve iptal sözleşme simülasyonları, hazine çekimi zincir makbuzuyla kanıtlandı.

## Başka bilgisayarda devam

Node 22.15.1, npm 10.9.2 ve Foundry 1.5.1 kullanın. npm ci ve npm test çalıştırın. npm run dev sonrasında ?testnet görünümünü açın. Salt okunur operatör denetimi için node --experimental-strip-types services/operator.ts --testnet çalıştırın.

.phase8/journal.json ve next.json yerel koşum dosyalarıdır ve Git'e dahil değildir. Yeni bilgisayarda eski journal olmadan phase8 komutuyla dağıtımları sıfırdan başlatmayın. Önce bu dosyadaki adreslerle zincir durumunu okuyup panel akışından devam edin. Derlenen artefact'lar forge build --root contracts ile üretilir.

## GitHub CI erişimi
GitHub Actions etkin. İş, Node 22.15.1 ve Foundry 1.5.1 ile `npm ci` ve `npm test` çalıştırır. İlk GitHub koşumu geçti. [İlk koşum](https://github.com/Sametergucc/awis-mvp/actions/runs/47436484686)

## Hackathon kapanışı · 5 Aralık 2026

- `?usdt` ekranı Aave V3 ve BENQI için 1–365 gün aralığında net USDT tahminini otomatik sıralar. Güncel gas fiyatı ve Chainlink kurları altı doğrulanmış gas makbuzuyla birleştirilir. Gas veya kur eksikse elle masraf girilebilir. Bir uygun havuzda masraf eksik kalırsa brüt karşılaştırma gösterilir. [Havuz ve gas kanıtları](POOLS.md#işlem-masrafı)
- Chrome’da 1366 ve 390 piksel genişlikte canlı verilerle 7 ve 30 gün, iki otomatik masraf, makbuz bağlantıları ve manuel masrafın sonucu değiştirmesi doğrulandı. Yerel komut satırı demosu üç kararı da üretti. [Kabul](MVP-ACCEPTANCE.md#hackathon-kapanışı--5-aralık-2026) · [Üç dakikalık akış](../README.md#hackathon--üç-dakikalık-türkçe-demo)
- Yerel operatör provası, kaynak makbuzu kesinleşmiş ve hedef teslimat henüz beklemedeyken yeniden başlatıldı. Bir tahsis oluştu ve çekim sonunda açık anapara sıfırdı. Test ağında mevcut teknik tur ve teslimattan sonra toparlanma kanıtı gösteriliyor. Teslimat öncesi yeniden başlatmayı aynı koşullarda sınamak için ekip denetimli test relayer erişimi bekleniyor. [Test ağı makbuzları](TESTNET-RUN.md#b--sürekli-operatörün-teknik-tahsisi)
- Fuji’de aynı ağa yapılan bağımsız Aave testi zincirde tamamlandı. Dispatch sarılı test USDC’sini kabul eden bağımsız getiri havuzu ve doğrulanabilir ekonomik girdiler açık. C-Chain ana ağındaki USDT ekranı salt okunur. Fuji–Dispatch teknik turu test USDC ile yürütülür. [Fuji Aave makbuzları](TESTNET-RUN.md#aave-v3-fuji--hazine-yatırma-ve-çekme-testi) · [Havuz adayları](POOLS.md)
- Son rota kontrolünde Fuji 62110391’den 62110451’e ilerledi. Dispatch iki sorguda da 34978’de kaldı. RPC hatasında diğer zincirin kanıtı ve eksik kalemler raporlanır. [Yeni rota ölçümleri](ROUTE.md#ekonomik-rota-yeniden-kontrolü--5-aralık-2026)

### Teknik takip

- Operatör eski kaynak veya hedef blokta yeni tahsisi engeller. Önceki işlemin aynı makbuz ve pozisyon üzerinden takibi yerelde ve geçmiş test ağı kaydıyla doğrulandı. [Kabul sonuçları](MVP-ACCEPTANCE.md#eski-blok-koruması-ve-bağımlılık-güncellemeleri)
- Sabit bağımlılık sürümleri temiz kurulumda test edildi ve `npm audit` sıfır bilinen açık bildirdi.
- Dispatch blok üretimi ve bağımsız uyumlu havuz açık. Yeni bir aday geldiğinde `route:economics` üzerinden varlık, arz kapasitesi ve pozisyon sahibi çekimi tek blokta okunabilir. Fuji hazine izin maliyetinin canlı simülasyonu var. Tam maliyet tablosu, geçerli kur ve teslimat tahmini ekonomik yürütme için hâlâ gerekli. [Kontrol ve ölçümler](ROUTE.md#test-ağı-teknik-kontrolü--5-aralık-2026)

Test ağı paneli Fuji okumalarında PublicNode, gerektiğinde Avalanche RPC kullanır. Fuji geçmişini geniş aralıkta, yedek uçta 100 blokluk aralıklarla okur. Vercel’de Dispatch okumaları aynı sitedeki salt okunur `/api/dispatch-rpc` uç noktasından geçer. Dispatch yanıt vermezse Fuji bakiyesi ve alınan geçmiş görünmeye devam eder. Eski Dispatch bloğu yeni transferi durdurur. Fuji’de teslimatı tamamlanmış fonun çekimi, Fuji’nin güncelliği ve olay geçmişi doğrulanınca yapılabilir. [Fuji PublicNode](https://avalanche-fuji-c-chain-rpc.publicnode.com/)

### İki test ağı kabulünün devamı

- Dispatch için iki güncel RPC gözlemi aynı blok ve hash’i döndürdü. Dexalot ilerledi ve ayrı bir Portfolio entegrasyonu gerektiriyor. Ters Aave rotası da Dispatch erişimine ve yeni kasa ile adaptöre bağlı. Mevcut rota korunuyor. Ekonomik kabul için gereken ilk somut girdi, blok üreten hedef üzerinde test varlığıyla uyumlu bağımsız havuz adresi ve likidite kaynağı. [Ağ ve havuz kanıtı](ROUTE.md#ekonomik-rota-kabul-kontrolü--5-aralık-2026)
- `route:economics` artık adayın pay sahibini ve bozdurma önizlemesini, geçmiş makbuzlardaki Teleporter izinlerini, onay simülasyonunu ve geçmiş gas kullanımının fiyat gözlemiyle çarpımını raporlar. Bu tanısal değerler ekonomik teklif alanlarına girmez. [Ham kanıtın özeti](TESTNET-RUN.md#kontrollü-teslimat-ön-kontrolü--5-aralık-2026)
- Kontrollü test ağı koşumu için hedef ağın ilerlediği ve hem komut hem token mesajının ekip denetiminde tutulabildiği bir ortam gerekiyor. Taslakta izinli teslimat gönderen adresleri ve iki mesaj için kabul adımları var. Yerel yeniden başlatma provası başarılı. [Kontrollü test planı](TESTNET-RUN.md#ayrı-test-dağıtımı-taslağı) · [Kabul sonuçları](MVP-ACCEPTANCE.md#iki-açık-kabulün-tekrar-sınanması)
