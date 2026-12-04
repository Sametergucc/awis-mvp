# Faz 4 · Fuji–Dispatch kabul kaydı

## Yerel teslimat

AsyncRoute aynı kaynak kodundan iki uç oluşturur. Havuzsuz uç kaynak kasasıdır. Hedef uç tek ERC-4626 ile çalışır. Hazine ilk aktarımı ve asgari payı doğrudan onaylar. Mevcut Faz 3 motoru zincirler arası çağrı üretimini test ağı kabulüne kadar kapalı tutar.

Her pozisyon kimliği kaynak EVM zinciri, kasa ve artan sayaçtan türetilir. ICM komutu kimlik, beklenen tutar ve asgari pay taşır. ICTT sendAndCall alıcı payload’ı aynı kimliği taşır. ICM mesaj kimliği ve ICTT taşıma mesaj kimliği ayrı işlem kayıtlarıdır. ICM callback’inde yerel messenger, uzak Warp blockchain ID ve eş kasa doğrulanır. Varlık callback’inde ayrıca yerel transferrer, uzak transferrer ve token doğrulanır. Alıcı işlem içinde allowance üzerinden tokenı çeker. Havuz tahsisi iki kayıt eşleşince ayrı işlemde yapılır. Deneme rotası her iki tarafta aynı ondalık basamağı gerektirir.

Transition kayıtlarını iki uçtan aynı kimlikle birleştir. Pozisyon başına ulaşılmış en ileri aşama kullanılır. Kaynak ve hedefin son gördüğü durumlar birbirine eklenmez. Kaynakta bekleyen transfer çekilebilir bakiye oluşturmaz. Hedefte yatırmadan sonra muhasebe pay cinsindendir. Dönüş sırasında pay ve hedefteki serbest bakiye sıfırlanır. Kaynaktaki çekim hakkı yalnızca transfer callback’i gerçekten tokenı teslim aldığında doğar. Yerel test 30 günlük gecikme sırasında çekimin reddini doğrular.

Havuzun verdiği pay sayısı alt sınırı karşılamazsa yalnızca yatırım işlemi geri alınır. Token hedef adaptörde kalır. Hedef hazine returnFunds ile aynı pozisyon için geri gönderebilir. ICTT alıcı callback’inin kendisi başarısız olduğunda protokol kalan tutarı yapılandırılmış fallbackRecipient adresine yönlendirebilir. O durum ayrıca ICTT CallFailed/transfer kayıtlarından ve fallback bakiyesinden izlenmelidir. Otomatik fallback mutabakatı yerel test kapsamı dışındadır. [Ava Labs alıcı arayüzü](https://github.com/ava-labs/icm-contracts/blob/main/contracts/ictt/interfaces/IERC20SendAndCallReceiver.sol) · [Home teslimat uygulaması](https://github.com/ava-labs/icm-contracts/blob/main/contracts/ictt/TokenHome/ERC20TokenHomeUpgradeable.sol) · [ICTT olayları ve taşıma alanları](https://github.com/ava-labs/icm-contracts/blob/main/contracts/ictt/interfaces/ITokenTransferrer.sol)

## Mutabakat

Foundry tek EVM üzerinde iki mantıksal zincir, ayrı kasa sözleşmeleri ve elle teslim edilen mesaj kuyruğu kullanır. Fixture sıfır taşıma ücretiyle aynı altı ondalıklı tokenı escrow üzerinden aktarır. Validator imzası, gerçek mint/burn, relayer ve gerçek ağ gas ücreti bu düzeneğe dahil değildir.

| Senaryo (TEST) | Başlangıç strateji tutarı | Havuz sonucu | Taşıma ücreti | Kaynağa dönen | Havuzda yuvarlama |
|---|---:|---:|---:|---:|---:|
| Varlık komuttan önce, sponsor 10 TEST ekler | 100 | +9,999999 | 0 | 109,999999 | 0,000001 |
| Komut önce, asgari pay koşulu reddedilir | 100 | 0 | 0 | 100 | 0 |

Sponsor ve hazine testte aynı hesaptır. İlk senaryoda cüzdanın son bakiyesi 999,999999 TEST, havuz bakiyesi 0,000001 TEST ve taşıma escrow bakiyesi sıfırdır.

## Test ağı kabulü açık

Salt okunur kontrolde Fuji blok 62039568 ve Dispatch blok 34953 görüldü. İki ağda messenger kodu mevcut. Bu projede doğrulanmış, birbirine kayıtlı home/remote çifti, hedef tokenı kabul eden dağıtılmış havuz, bağlanmış uç kasalar ve fonlanmış test ağı imzalayıcısı sağlanmış değil. Sonraki deneme öncesi iki yönde Warp kimlikleri, relayer, fallback sahipliği, gas limitleri ve hedef token hassasiyeti doğrulanmalıdır.

Gönderim, hedef teslim, tahsis, çıkış ve kaynak teslimi için test ağı işlem kimlikleri ve fiili ücretler henüz yoktur. Gerçek kabul kaydında her adım için zincir, işlem hash’i, blok, gasUsed × effectiveGasPrice, varsa relayer ücreti ve token bakiye farkı tutulmalıdır. AVAX ve DIS ayrı raporlanır. Doğrulanmış dönüşüm kuru olmadan USDC toplamına eklenmez.
