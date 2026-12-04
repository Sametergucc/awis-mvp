# AWIS MVP

## Faz 12 · Sürekli test ağı operatörü

Varsayılan mod ekonomik girdileri denetler. Dispatch getiri kaynağı, doğrulanmış ücret ve kur verileri ile teslim süresi tahmini eksik olduğunda `veri yetersiz` döner. Mevcut `node --experimental-strip-types services/operator.ts --testnet` salt okunur politika komutu kullanılabilir.

Teknik yürütme için ayrı bir test operatörü kullanın. `cast wallet new <repo-dışındaki-korumalı-dizin> awis-operator` şifreli Ethereum keystore oluşturur ve parola girişini gizler. Keystore dosyasının ve parolayı hizmete sağlayan, yalnızca hizmet hesabının okuyabileceği dosyanın **mutlak yollarını** sırasıyla `AWIS_KEYSTORE_FILE` ve `AWIS_KEYSTORE_PASSWORD_FILE` ile verin. Dosyaları repo dışında tutun. Operatörün Fuji'de test AVAX ve Dispatch'te DIS bakiyesi gerekir.

```sh
node --experimental-strip-types services/testnet-operator.ts --once
node --experimental-strip-types services/testnet-operator.ts --review --operator=<operatörün-açık-adresi>
node --experimental-strip-types services/testnet-operator.ts --fixture --revision=<zincirdeki-sürüm> --execute
```

`--review` zincir durumunu ve gerekiyorsa Fuji'deki **imzasız hazine çağrılarını** gösterir. Örnek politika 1 saat, 0,1 test USDC açık anapara limiti, 0,01 test USDC asgari net avantaj ve 19,9 test USDC rezerv kullanır. Hazine politikayı ve kasaya verilecek tam 0,1 test USDC harcama iznini kendi hesabıyla imzalar. İmzadan sonra zincirdeki gerçek sürümü tekrar okuyun. `--execute` ve seçilen sürüm açıkça etiketli teknik moda izin verir. Demo bir yıllık %25 varsayımsal hedef APR ve sıfır varsayımsal maliyet kullanır. Fiilî ağ ücreti işlem sahibinin gas bakiyesinden ödenir.

Servis `.phase12/` dizininde işlem hash'ini, nonce'u ve imzalanacak parametreleri yayın öncesi kaydeder. İmzalı işlem baytları bellekte kalır. Süreci aynı dizin ve sürümle yeniden başlatın. Makbuz gecikirse mevcut hash izlenir. Yeniden yayın gerekirse aynı nonce ve hash kullanılır. RPC nonce değişikliği veya geri dönen makbuz inceleme gerektirir. Operatör tahsisi ve teslim alınmış fonun havuza yatırılmasını imzalar. Yetki yatırım öncesi kapanırsa hazine teslim alınmış varlığı geri çağırabilir. Çıkış ve cüzdana çekim hazine tarafından imzalanır.

Yerel uçtan uca sınama için temiz bir `npm run panel:local` oturumu açın ve başka bir terminalde `npm run test:route-operator` çalıştırın. Test ayrı şifreli test imzalayıcısıyla yayın, makbuz öncesi yeniden başlatma, hedef yatırım, iptal ve hazine çekimini sınar. [Faz 12 kabul ve test ağı bağımlılıkları](docs/HANDOFF.md)

Teknik test ağı operatör denemesinde `npm run testnet:operator-demo` imza isteğini yerelde hazırlar. Komut, tamamlanmış Faz 8 journal'ını, doğrulanmış havuzu ve etkin politikayı kullanır. Tam 0,1 test USDC iznini önce hazine imzalar. Komut tekrar çalıştırıldığında tahsisi operatör imzalar. Teklif kimliği politika sürümüne bağlıdır ve aynı sürümde kullanılmış teklif zincirden tespit edilir. İmza sayfası `npm run phase8:sign` ile açılır. Test varsayımı ekonomik tekliflerde kullanılmaz.

[Nerede kaldık ve ilk yapılacak işlem](docs/HANDOFF.md)

## Faz 6 · Temiz kurulum ve otomasyon demosu

Node 22.15.1, npm 10.9.2 ve PATH üzerinde Foundry 1.5.1 ile proje kökünde `npm ci` ve `npm test` çalıştırın. Üç terminalde sırasıyla `npm run panel:local`, `npm run operator` ve `npm run dev` başlatın. Panel başlatıcı adres dosyasını oluşturduktan sonra operatör çalışmaya başlar. Yerel servisler test hesaplarıyla çalışır.

1. Vite adresinde yerel test cüzdanını bağlayın. Manuel teklifi inceleyip imzalayın ve hedefe ulaştığında havuza yatırın. Operatör hedefteki başarılı yatırımı kaynak kasaya teyit ettirir.
2. Manuel pozisyonu geri çağırıp cüzdana çekin. Otomasyon bölümünde örneğin 150 TEST limit, 0,01 TEST beklenen asgari avantaj, 24 saat geçerlilik seçin. Bütçe bölümündeki rezerv politikaya dahil edilir. İzin ve politika işlemlerini imzalayın.
3. Operatörün 100 TEST tahsisini, sürüm numarasını ve sonraki değerlendirme nedenini izleyin. Politikayı iptal edin. Mevcut pozisyonu manuel geri çağırabilirsiniz.
4. A/B/C testini tekrarlamak için bağımsız ve temiz bir `npm run panel:local` oturumunda, sürekli operatörü ayrıca başlatmadan `npm run test:automation` çalıştırın. Bu komut operatörü senaryo içinde çağırır ve işlem hash’lerini basar.

[Kabul raporu ve yerel işlem kanıtları](docs/MVP-ACCEPTANCE.md)

## Faz 5 · Hazine paneli

Foundry araçları PATH üzerindeyken bir terminalde `npm run panel:local`, diğerinde `npm run dev` çalıştırın. İlk komut Anvil üzerinde altı ondalıklı TEST, ERC-4626 havuzu, kaynak/hedef kasa ve teslimat kuyruğunu dağıtır. Kuyruk işlemleri ayrı yerel hesaptan teslim edilir. Ağ süreci kapatılınca bu geçici dağıtım sona erer.

Panelde yerel test cüzdanını seçin veya Anvil 31337 üzerinde dağıtımın sahibi olan bir tarayıcı hesabını bağlayın. RPC adresi http://127.0.0.1:18545 şeklindedir. Tahmini oran ve maliyetler örnektir. Bakiye, harcama izni, havuz payı karşılığı ve işlem geçmişi zincirden okunur. Sayfayı yeniden açtıktan sonra aynı hesabı bağlayarak izlemeye devam edin.

Masaüstü ve mobil tarayıcı testi için çalışan panelin adresini PANEL_URL ile belirtip `node --experimental-strip-types services/panel.browser.ts` çalıştırın. Test varsayılan olarak Edge ve 127.0.0.1:5175 kullanır. Test ağı geçmişi doğrulanmış dağıtımdan sonra apps/web/public/testnet-deployments.json dosyasında 43113 ve 779672 anahtarları altında address ve metin türünde fromBlock değerlerini bekler. Bu panelin işlem imzalama yolu yalnızca yerel dağıtım içindir.

## Faz 3 · Teklif ve onay

`services/decision.ts` içindeki `decide(scenario)` açıkça verilen Unix saniyesini kullanır. Oranlar yıllık baz puan, tutarlar en küçük token birimidir. Basit faiz 365 günlük yıl üzerinden hesaplanır. Kaynakta tüm vade, hedefte gidiş, dönüş ve boşta bekleme çıkarıldıktan sonraki süre getiri kazanır. Model ücretlerin ayrı bir bakiyeden ödendiğini varsayar. Her ücret kayıtlı kur kesriyle yukarı, iki strateji arasındaki faiz farkı aşağı yuvarlanır. Dönüş ödeme gününe planlanır. Zaman yetmezse en erken mümkün dönüş gösterilir. Başa baş süresi aynı oranlar korunursa masrafların karşılandığı ilk tam saniyedir. Hesaplanan sonuçta null süre, başa baş noktasının bulunmadığını belirtir.

Teklif kimliği sürüm etiketli, anahtarları sıralanmış girdi kaydının Keccak-256 özetidir. Oran, veri zamanı veya maliyet varsayımı değişince kimlik yeniden hesaplanır. Yerel kasa için hazine önce approveQuote, sonra executeQuote işlemini imzalar. Kasa sahibi, zincir, kasa, varlık, sabit havuz, tutar, asgari pay, kayıt kimliği, tek kullanım ve süre sınırı sözleşmede uygulanır. APR, kur, masraf ve dönüş süresi karar motorunun tahminleridir. Zincirler arası teklifler Faz 4 adaptörü hazır olana kadar çağrı üretmez. Test girdileri yerel fixture verileridir.

## Faz 2 · Yerel kasa

Foundry 1.5.1 kurulu ve `forge` PATH üzerinde olmalıdır. `npm test` web derlemesi ve başlangıç kontrollerinden sonra Solidity 0.8.30 ile yerel EVM testlerini çalıştırır. İlk çalışmada derleyici indirilir. Yalnızca kasa testleri için kökten `forge test --root contracts` çalıştırın.

`contracts/src/Treasury.sol` standart tek ERC-20 ile çalışır. Fonlamada transfer tamamlandıktan sonraki cüzdan bakiyesi istenen rezervden küçükse işlem tümüyle geri alınır. Rezerv kontrolü yalnızca bu fonlama anında geçerlidir. Hazine cüzdanı kalan bakiyesini daha sonra serbestçe harcayabilir.

Hazine adresi, token ve ERC-4626 havuzuna bağlı adaptör dağıtımda sabitlenir. Tek ekonomik hak sahibi hazinedir, bu nedenle ek makbuz tokenı çıkarılmaz. Havuz paylarını adaptör tutar. Hazine tahsisi imzalar ve payları kısmen veya tamamen bozdurabilir. Guardian yalnızca yeni tahsisleri durdurabilir. Hazine yeniden açabilir ve duraklama sırasında da geri çekebilir. balances() boşta duran varlığı, havuz paylarını ve tahmini varlık karşılığını raporlar. Tahmini karşılık anlık çıkış likiditesini garanti etmez.

Faz 1, Fuji C-Chain ile Dispatch Testnet arasındaki rotanın fizibilitesini ve başlangıç uygulamasını içerir. Yeni projenin bağımlılıkları bu dizine kurulur.

## Çalıştırma

Node 22.15.1 ve npm 10.9.2 ile proje kökünde:

```sh
npm ci
npm test
npm run dev
```

Vite terminalde yerel adresi gösterir. `npm run build` tipleri kontrol eder ve apps/web/dist dizinini üretir. `npm test` derleme ile başlangıç testlerini tek komutta çalıştırır. Normal geliştirme akışı için cüzdan veya RPC gerekmez.

## Test ağı okuması

`npm run route:check` resmi açık RPC’leri kullanır. Başka bir uç gerekirse .env.example dosyasını .env olarak kopyalayıp ilgili adresi yerelde değiştirin. Komut zincir kimlikleri ve sözleşme durumunu okur. Genel CI bu dış hizmetlere bağlı değildir.

[Ürün kapsamı](docs/PRODUCT.md) · [Rota ve faz bağımlılıkları](docs/ROUTE.md) · [Mimari kararlar](docs/ARCHITECTURE.md)

Faz 2 başlangıcı, altı ondalıklı yerel token ve ERC-4626 test havuzuyla hazine kasasının fonlama ve geri çekim akışıdır.

## Faz 10 · Üç dakikalık Türkçe demo

Ön hazırlık: Temiz kurulum için npm ci ve npm test çalıştırın. Yerel A/B/C kanıtını taze bir panel:local oturumunda npm run test:automation ile üretin. Bu test kendi operatör süreçlerini başlatır. Etkileşimli fixture gösterimi için Faz 6 demo adımlarını kullanın. Test ağı durum kontrolü için proje kökünde `node --experimental-strip-types services/operator.ts --testnet` çalıştırın. Panelin ?testnet görünümü aynı zincir okumalarını kullanır.

| Süre | Anlatım ve ekrandaki kanıt |
|---|---|
| 0:00–0:35 | “Hazine önce ödeme rezervini ayırıyor. Kalma seçeneğinin baz getirisi sıfır.” Test ağı panelinde Ekonomik teklif, bakiye ve veri yetersiz kararını göster. |
| 0:35–1:10 | “Havuz Dispatch'te, kaynak kasa Fuji'de dağıtıldı. Karşı eşlemeyi tamamladık ve 0,1 test USDC hazineye döndü.” TESTNET-RUN.md içindeki iki ağın işlem kimliklerini ve Test ağı operatörü bölümündeki nedenleri göster. |
| 1:10–1:45 | “Şimdi yerel fixture'a geçiyorum. Manuel 100 TEST yatırımı hazineye döndü.” Faz 10 kabul tablosunda A gönderim ve çekim makbuzlarını göster. |
| 1:45–2:25 | “Aynı havuza sürüm 1 ile 150 TEST toplam limit verdik. Operatör 100 TEST gönderdi. Yeniden başlayan süreç aynı pozisyonu buldu.” B makbuzunu, panelde politika sürümünü ve test:automation çıktısını göster. |
| 2:25–3:00 | “Fixturedaki ücret yükselince, veri eskidiğinde veya limit aşılınca yeni tahsis oluşmadı. İptalden sonra geri çekebildik.” Üç engelleme nedenini ve son çekim makbuzunu göster. Gerçek ekonomik otomasyonun açık kaldığını belirt. |

[Güncel MVP kabulü ve kanıtlar](docs/MVP-ACCEPTANCE.md)
