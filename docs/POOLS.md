# AWIS havuz kataloğu

5 Aralık 2026 Türkiye saatiyle yapılan araştırma. Kapsam, AWIS’in Fuji–Dispatch test rotası, karşılaştırılabilir Avalanche L1 test adayları ve USDC cinsinden Avalanche C-Chain ana ağ referansları. Taranan kayıtların dışında listelenmemiş sözleşmeler bulunabilir.

## Hackathon’da kullanılacak kanıtlar

AWIS’in kendi Dispatch havuzuyla gerçek zincirler arası gidiş-dönüş ve bağımsız Aave V3 Fuji havuzuyla gerçek yatırma–çekme ayrı ayrı tamamlandı. İki testi tek akışta birleştiren en somut aday **Dispatch → Fuji Aave → Dispatch**. Aave’nin resmî StataTokenFactory’si, Circle Fuji test USDC için ERC-4626 adaptörünü oluşturmayı salt okunur simülasyonda kabul etti. Adaptörün mevcut kaydı sıfır, bu ters rota için yeni iki kasa ve ayrı uçtan uca kabul gerekiyor. [Test makbuzları](TESTNET-RUN.md) · [Ters rota kanıtı](ROUTE.md#havuz-araması--beam-ve-aave-ters-rota-adayı)

### Dispatch sarılı test USDC taraması

5 Aralık 2026 saat 02:08 TSİ’de Dispatch RPC başı **34978** idi. Avalanche Data API, sarılı USDC `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99` için üç sayfada **254 transfer** ve sıfır adres dahil **104 farklı taraf** döndürdü. Son indeksli transferin blok hash’i RPC başıyla eşleşti. RPC üzerinden **34579–34978** aralığında ayrıca 15 token transferi ve üç ERC-4626 `Deposit` olayı görüldü. Üç yatırma olayının yayıcısı AWIS’in teknik havuzu. [Avalanche transfer API’si](https://build.avax.network/docs/api-reference/data-api/evm-transactions/listTransfers)

Transfer tarafları ve yatırma olayı yayıcıları, 34978. blokta sözleşme kodu ve token eşleşmesi açısından kontrol edildi. Kod bulunan adresler AWIS hedef kasası, sarılı token sözleşmesi ve AWIS teknik havuzuydu. `asset()` eşleşmesi yalnızca teknik havuzda görüldü. Taramada indeksli transferler ve belirtilen olay aralığı kullanıldı. Kullanılmamış veya listelenmemiş bir sözleşmenin varlığı bu yöntemle elenemez.

**Doğrulanmış bağımsız alternatif.** Aave V3 Fuji `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40`, blok 62112770 (02:09:06 TSİ). Altı ondalıklı Circle test USDC `0x5425890298aed601595a70AB815c96711a31Bc65` ile eşleşti ve rezerv yatırmaya açıktı. Rezervin anlık nakdi **168,478525 test USDC**, yıllık arz oranı yaklaşık **%0,09145**. Çekilebilir tutar pay sahibinin pozisyonuna ve o andaki rezerv likiditesine bağlı. Bu varlık için StataToken kaydı bu blokta da sıfır. Fuji’de Aave yatırma ve çekme makbuzları var. Dispatch → Fuji → Dispatch entegrasyonu için çalışan kaynak ağ ve ayrı kasa/adaptör kurulumu gerekiyor. [Aave Fuji dağıtımı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol) · [Fuji yatırma ve çekme kanıtı](TESTNET-RUN.md#aave-v3-fuji--hazine-yatırma-ve-çekme-testi)

## Test ağı havuzları ve adayları

| Ağ | Havuz veya ürün | Adres | Varlık ve AWIS durumu |
|---|---|---|---|
| Fuji `43113` | Aave V3 | `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` | Circle test USDC `0x5425890298aed601595a70AB815c96711a31Bc65`. **0,1 test USDC yatırma ve çekme zincirde tamamlandı.** [Aave adres kaydı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Fuji.sol) |
| Dispatch `779672` | AWIS teknik ERC-4626 | `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | Sarılı test USDC `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99`. **Zincirler arası gidiş-dönüş zincirde tamamlandı.** Pay değerindeki artış bağışa bağlı. [Makbuzlar](TESTNET-RUN.md) |
| Beam `13337` | BeamSwap USDC/WBEAM | `0xA9EA3e595E5b8D0fF3aa4fA3A488ee44d39E357a` | Blok 2534599, iki rezerv pozitif. Beam USDC `0x007Fdc86FD12924C9116025C7F594843087397E3` ve WBEAM. Farklı USDC, iki varlıklı AMM. [Beam kayıtları](https://github.com/BuildOnBeam/beam-subnet) |
| Fuji `43113` | Suzaku sAVAX teminat kasası | `0x85F212C69f0C567011E1eCFf956dCc0014754A2c` | Blok 62107367, `collateral()` = `0x59fbBa1845690Fb202d69a77CFEc5564df12D3DE`. Deneme sAVAX teminatı. [Suzaku dağıtımları](https://docs.suzaku.network/suzaku-protocol/deployments) |
| Fuji `43113` | LFJ V2.1 USDC/USDT 1 bps | `0x5091b52d5a2f2dFd5b29B103481d6cAc1Be1eB07` | LFJ test USDC + USDT |
| Fuji `43113` | LFJ V2.1 AVAX/USDC 20 bps | `0x099deb72844417148E8ee4aA6752d138BedE0c39` | WAVAX + LFJ test USDC |
| Fuji `43113` | LFJ V2 AVAX/USDC 10 bps | `0x3B66c7FC8D2689678f79fa1eCd772E83591B04Ea` | WAVAX + LFJ test USDC |
| Fuji `43113` | LFJ V2 AVAX/USDC 20 bps | `0x88F36a6B0e37E78d0Fb1d41B07A47BAD3D995453` | WAVAX + LFJ test USDC |
| Fuji `43113` | LFJ V1 AVAX/USDC | `0x9371619C8E2A487D57FB9F8E36Bcb0317Bff0529` | LFJ test USDC + WAVAX |
| Fuji `43113` | LFJ V1 USDC/USDT | `0x8625feb95141008FE48ea5cf8A7dd84A83a72d9E` | V1 fabrikanın `getPair()` sonucu, LFJ test USDT + USDC |
| Fuji `43113` | USDV SidechainLP | `0x2b4161E409C2a36146B38De760Dfc8C69C3695e7` | Protokolün test dağıtım kaydı. AWIS varlığı ve çekim koşulları doğrulanmadı. [USDV dağıtımları](https://docs.usdv.money/docs/technical-reference/mainnet) |
| Dexalot Testnet `432201` | Portfolio / OmniVault adaylığı | — | Portfolio test akışı mevcut. AWIS tokenını kabul eden bir testnet OmniVault adresi ve çekim kanıtı doğrulanmadı. [Portfolio](https://docs.dexalot.com/en/contracts/Portfolio.html) · [OmniVault](https://docs.dexalot.com/en/articles/omnivaults/) |
| Echo Testnet `173750` | Olası hedef zincir | — | Fuji kaynaklı ICM mesajı görüldü. AWIS tokenı için havuz ve iki yönlü geri dönüş doğrulanmadı. [Önceki RPC taraması](ROUTE.md#iki-alternatif-l1) |

LFJ çiftlerinin varlıkları Fuji blok **62107949**’da RPC üzerinden okundu. LFJ test USDC `0xB6076C93701D6a07266c31066B298AeC6dd65c2d`, test USDT `0xAb231A5744C8E6c45481754928cCfFFFD4aa0732`. Bu çiftler farklı test USDC kullanıyor ve AMM likiditesi için iki varlık içeriyor. [LFJ Fuji dağıtımları](https://developers.lfj.gg/deployment-addresses/fuji)

## Avalanche C-Chain ana ağ referansları

Zincir `43114`, blok **102223716**, 5 Aralık 2026 **00:14:45 Türkiye saati**. Yerel USDC `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E`, USDC.e `0xA7D7079b0FEaD91F3e65f86E8915Cb59c1a4C664`. Bunlar AWIS test tokenlarından ayrı varlıklar. `totalAssets()` toplam varlığı gösterir. Ödeme günü için kullanılabilecek tutar, pozisyona göre çekim koşulu ve likiditeyle ayrıca ölçülür.

| Protokol ve ürün | Sözleşme | Ölçüm | Durum veya tür |
|---|---|---:|---|
| Aave V3 Pool | `0x794a61358D6845594F94dc1DB02A252b5b4814aD` | USDC rezerv kaydı okundu | Lending |
| Aave V4 Core USDC Tokenization Spoke | `0x01D7f7B7CE2123192fECC20bd1caF3e4d9e4C10D` | 59.360,761948 USDC toplam | Tokenize Aave V4 arzı |
| BENQI qiUSDCn | `0xB715808a78F6041E46d61Cb123C9B4A27056AE9C` | 2.895.649,316777 USDC `getCash()` | Lending, yerel USDC |
| BENQI qiUSDC | `0xBEb5d47A3f720Ec0a390d04b4d41ED7d9688bC7F` | 557.735,387519 USDC.e `getCash()` | Lending, köprülenmiş USDC.e |
| Spark spUSDC | `0x28B3a8fb53B741A8Fd78c0fb9A6B2393d896a43d` | 89.623,825952 USDC toplam | ERC-4626 |
| Euler 9Summits Cluster | `0x37ca03aD51B8ff79aAD35FadaCBA4CEDF0C3e74e` | 42.302,700621 USDC toplam | EVK |
| Euler 9Summits USDC | `0x4aF3aBE954259fb70b97C57EBD7Ac1eb822028Ef` | 17.665,533260 USDC toplam | Euler Earn |
| Euler Turtle USDC | `0x9a068610a01ED38e0a1299908f6951F7dd80ECD8` | 11,073153 USDC toplam | Euler Earn |
| Euler Escrowed collateral | `0xf524d75b7Fedf6301996A21337FFA45D330e60EF` | 0 USDC toplam | Teminat kasası |
| Euler Re7 Labs Cluster | `0x39dE0f00189306062D79eDEC6DcA5bb6bFd108f9` | 7.818.453,084431 USDC toplam | Euler kaydında kullanım dışı |
| Euler MEV Capital Avalanche Cluster | `0x69B07dB605d0A08fbE9245c1466880AA36c8E1A7` | 6,533926 USDC toplam | Euler kaydında kullanım dışı |
| Euler K3 Capital Cluster | `0x6fC9b3a52944A577cd8971Fd8fDE0819001bC595` | 57.265,493643 USDC toplam | Euler kaydında kullanım dışı |
| Euler Keyring zkVerified Cluster | `0x8f23Da78e3F31Ab5DEb75dC3282198bed630ffde` | 6.223.776,721865 USDC toplam | Euler kaydında kullanım dışı |
| Euler Turtle Cluster | `0xA9B21f76a3CD97F3e886Bf299abc5F7cCca58d5f` | 505,992685 USDC toplam | Euler kaydında kullanım dışı |
| Euler Re7 USDC | `0xEAF77Df5D03306bCA4EE8b58B6821E6acA76309d` | 2.897.099,567059 USDC toplam | Euler kaydında kullanım dışı |

Euler `metadata?chainId=43114` sorgusunda 73 adresli kayıttan, tam dayanak adresine göre 10 USDC eşleşmesi bulundu. 10 sözleşme `asset()` ve `totalAssets()` ile zincirden okundu. BENQI `underlying()` ve `getCash()` ile doğrulandı. Spark ve Aave V4 dayanağı `asset()` ile doğrulandı. Morpho’nun V1 ve V2 keşif uçları `43114` sorgusuna HTTP 400 verdi. Bu sorgulardan havuz adresi doğrulanmadı. [Aave V3 adres kaydı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Avalanche.sol) · [Aave V4 adres kaydı](https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV4Avalanche.sol) · [BENQI](https://docs.benqi.fi/resources/contracts/core-markets) · [Spark](https://data.spark.finance/savings/spusdc) · [Euler](https://docs.euler.finance/build/data-querying/perspectives/) · [Morpho](https://docs.morpho.org/developers/earn/tutorials/get-data/)

## USDT getiri demosu

Avalanche C-Chain `43114`, yerel USDT `0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7`. Demo cüzdan isteği açmadan aynı blokta rate, varlık ve likidite okur. Fuji–Dispatch test USDC yürütmesi ayrı akışta gösterilir.

| Havuz | Adres | Getiri ve likidite okuması |
|---|---|---|
| Aave V3 USDT | `0x794a61358D6845594F94dc1DB02A252b5b4814aD` | `getReserveData` arz APR’si. Varlık, aToken nakdi, sanal rezerv, durum bayrakları ve arz limiti birlikte okunur. [Aave Pool](https://aave.com/docs/aave-v3/smart-contracts/pool) |
| BENQI qiUSDTn | `0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF` | `supplyRatePerTimestamp` yıllığa çevrilir. `underlying`, `getCash`, liste durumu ve yatırma duraklatması kontrol edilir. [BENQI Core Markets](https://docs.benqi.fi/resources/contracts/core-markets) |

Euler’in taranan yerel USDT havuz kaydında kullanım dışı olarak işaretlenmeyen tek eşleşme teminat emanet kasasıydı. Demo, iki doğrulanmış getiri adaptörünün okumasını sıralar. Beş dakika ve daha eski bloklar, uyuşmayan tokenlar ve örnek pozisyonu karşılamayan anlık likidite sıralamadan çıkarılır. [Euler keşif kaydı](https://docs.euler.finance/build/data-querying/perspectives/)

### İşlem masrafı

Üç izin, yatırım ve çekim örneğinin toplam gas kullanımı güncel C-Chain `eth_gasPrice` okumasıyla çarpılır. Sonuç Chainlink AVAX/USD ve USDT/USD fiyatlarıyla USDT’ye çevrilir ve en küçük USDT birimine yukarı yuvarlanır. Fiyatlar havuzla aynı bloktan, gas fiyatı sorgu anında okunur. Gas fiyatı 5 dakika, fiyat akışları 24 saat ve makbuz örnekleri 90 gün geçerlidir. Zaman damgası gelecekte olan, süresi dolmuş veya fiyat cevabı geçersiz olan kaynaklar otomatik masrafı durdurur. Her uygun havuzda geçerli masraf varsa net sıralama gösterilir. Masraflar zincir durumuna, cüzdan iznine ve işlemin gerçekleştiği ana göre değişebilir. [Avalanche Chainlink kayıtları](https://docs.avax.network/integrations/chainlink-data-feeds)

| Havuz | İzin gas | Yatırma gas | Çekim gas | Toplam gas |
|---|---:|---:|---:|---:|
| Aave V3 | 53.944 | 258.091 | 206.115 | 518.150 |
| BENQI qiUSDTn | 36.508 | 217.986 | 499.081 | 753.575 |

Örnekler 4 Aralık 2026 tarihli başarılı doğrudan çağrılardır. Aave’de `approve`, `supply`, `withdraw`; BENQI’de `approve`, `mint`, `redeemUnderlying` doğrulandı. Her adımın alıcısı, işlem çağrısı, olay kaydı, blok zamanı ve `gasUsed` değeri herkese açık Avalanche C-Chain RPC üzerinden okundu. [Altı makbuzun işlem kimlikleri](../services/usdt-gas-samples.ts) · [PublicNode Avalanche RPC](https://avalanche-c-chain-rpc.publicnode.com/)
