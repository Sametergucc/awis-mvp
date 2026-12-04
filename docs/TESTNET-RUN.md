# Faz 8 · Fuji–Dispatch gidiş-dönüş kaydı

**Durum: fonlama bekleniyor.** 4 Aralık 2026'da hazine `0xe5a5fD12e3f9360838A5FD36372499db5999C041` için Fuji blok 62080219 ve Dispatch blok 34956 civarında kontrol yapıldı. Fuji test USDC 0, Fuji AVAX 0, Dispatch DIS 0. Başlatılan transfer veya yoldaki fon yok. Hedef deneme tutarı 0,1 test USDC.

## Gerçek sözleşme ön kontrolü

Fuji blok 62080154'te home kod özeti `0xe2dc6e83f3e87779a0a317a85b004a6154476aa44b06925819c4057ab5451262`; Dispatch blok 34956'da remote kod özeti `0x55d3df4995827f366e81ff5461302599b5a27ab753fdf60f4fd6ea071ffe9256`. İki runtime içinde de AsyncRoute'un sendAndCall seçicisi 0x65690038 ve altı parametreli receiveTokens seçicisi 0x94395edd bulundu. Kaynak protokol alıcıya harcama izni verir; alıcı tam tutarı transferFrom ile çeker. Callback başarısızsa veya izin tamamen harcanmazsa kalan tutar fallbackRecipient adresine yönlendirilir. Bu koşumda her iki yöndeki fallback adresi hazine hesabıdır. Uygulama ICM komutunu ve token teslimini ayrı doğrular. Seçici kontrolü çalışan uçtan uca teslimat veya birebir kaynak kod eşlemesi değildir. [Remote teslimat kodu](https://github.com/ava-labs/icm-contracts/blob/main/contracts/ictt/TokenRemote/ERC20TokenRemoteUpgradeable.sol)

## Çalıştırma ve devam

İmza sayfasını ayrı terminalde `npm run phase8:sign` ile açın. Varsayılan adres http://127.0.0.1:4188/ ve portu SIGN_PORT ile değiştirebilirsiniz.

Proje kökünde `npm ci`, `forge build --root contracts` ve `npm run phase8 -- 0xe5a5fD12e3f9360838A5FD36372499db5999C041` çalıştırılır. İlk imza Dispatch üzerinde test havuzu dağıtımı içindir; 0 USDC, gas DIS. Sonra kaynak ve hedef kasalar dağıtılır, eşleri bağlanır, tam 0,1 USDC için izin ve gönderim hazırlanır. Ekip havuzu başlangıçta boştur. Sponsor katkısı bu denemede planlanmamıştır.

Komut her imza için özeti terminalde, tam EVM isteğini .phase8/next.json içinde verir. Aynı cüzdan ve proje dizini kullanılmalıdır. İmzalı işlemin hash'i ile `npm run phase8 -- <açık-adres> <hash>` çalıştırılır. Komut gönderici, nonce, hedef, calldata ve değeri karşılaştırır. Makbuz onaylandıktan sonra normal komut sonraki adımı hazırlar. İşlem yayınlanıp hash kaybolduysa imza isteği oluşturulduğu bloktan itibaren hazine nonce'u aranır. Bekleyen işlemde aynı nonce korunur. Journal ve sözleşme derleme çıktılarını koşum boyunca saklayın. Uyuşmayan nonce veya başarısız makbuzda durup zinciri inceleyin.

Her makbuz .phase8/journal.json içinde ağ, hash, blok, UTC, gerçekleşen olaylar ve gasUsed × effectiveGasPrice ile saklanır. Teslimat gecikirse hedef pozisyon kaydı okunur. Teslimat görünmüyorsa messenger ve transferrer olaylarından CallFailed, fallback hazine bakiyesi ve relayer durumu ayrıca incelenir. Başka bir gidiş başlatılmaz.

| Aşama | Ağ | İşlem hash / blok zamanı | Gerçekleşen tutar |
|---|---|---|---|
| Dağıtımlar ve eş bağlama | Dispatch ve Fuji | Bekliyor | — |
| İzin ve gidiş | Fuji | Bekliyor | — |
| Komut, token teslimi ve havuza giriş | Dispatch | Bekliyor | — |
| Payların bozdurulması ve dönüş | Dispatch | Bekliyor | — |
| Kaynak kasaya teslim ve cüzdana çekim | Fuji | Bekliyor | — |

Bu koşuma ait hazine gas harcaması şu ana kadar 0 AVAX ve 0 DIS. Gerçekleşen yatırım getirisi ve son bakiye mutabakatı açık. Tamamlamada hazine makbuzlarına iki yöndeki relayer makbuzları da ayrı ödeyen ve ücretle eklenmeli. Kabul, Fuji USDC Transfer olayı ile hazine cüzdanı bakiye okumasının birlikte doğrulanmasına bağlıdır.

## Fonlama güncellemesi · 4 Aralık 2026
Fuji blok 62080574 ve Dispatch blok 34957 kontrolünde hazine 0,5 test AVAX ve 2 DIS tuttu. Dispatch havuz dağıtımı simülasyonu 1.078.898 gas verdi. İlk imza bekleniyor; henüz koşum işlemi gönderilmedi.

Dispatch havuz dağıtımı doğrulandı. Blok 34958, 4 Aralık 2026 10:59:33 UTC, işlem 0x3d6e5341ff0645fa354985f391aab5e10f7eaa44f889535ae64c9a8775e4421a, havuz 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374. Gönderilen USDC 0, gas gideri 0,0016038675 DIS. Fuji kaynak kasa imzası bekleniyor.
Fuji kaynak kasa dağıtımı. Hash 0xb4c45a46b4a5b8d8d092e42055a35cbcae67d5bc0e0e0bf264f21f45fdd6efc7, blok 62081023, UTC 2026-12-04 11:04:24Z, kasa 0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374, ücret 301549920 wei AVAX, taşınan USDC 0.
Dispatch hedef kasa dağıtımı. Hash 0x60d236b3fbebb12d60863e4dcb4483666c9d49b45d7b32cf21c0b1d202871e2f, blok 34959, UTC 2026-12-04 11:06:06Z, kasa 0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce, ücret 2862117000000000 wei DIS, taşınan USDC 0.
Fuji kaynak eşlemesi. Hash 0x3b53efa6a0541b6289fd96215e5f6e8c8344223b7049df662e488de9d0e01291, blok 62081403, UTC 2026-12-04 11:12:03Z, ücret 7397280 wei AVAX, taşınan USDC 0. peer() Dispatch kasası 0x4ca4a300D18F7f1f6889e923E1c32db4cf1a55Ce döndürdü.
