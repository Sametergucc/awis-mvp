# Faz 9 · Panel kabul kaydı

Panelin ?testnet modu Faz 8 makbuzlarındaki Fuji kaynak kasasını ve Dispatch hedef kasası ile havuzu kullanır. Ana görünüm yerel demodur. npm run build ve npm test proje kökünde çalışır. Tarayıcı testini tekrarlamak için üretim paketini Vite preview ile 127.0.0.1:5179 üzerinde sunup node --experimental-strip-types services/phase9.browser.ts çalıştırın.

| Kanıt | Sonuç |
|---|---|
| Gerçek RPC, gerçek Edge, salt okunur | Hazine bakiyesi 20 Fuji test USDC, hedef kasanın maxWithdraw değeri 0. Havuz asset() beklenen remote tokenı döndürdü; 100000 alt birim için previewDeposit 100000. |
| Gerçek cüzdan · önceki imza sayfası | Dispatch havuzu, Fuji kasası, Dispatch kasası dağıtıldı ve Fuji peer kaydı tamamlandı. Makbuzlar TESTNET-RUN.md içinde. |
| Gerçek cüzdan · yeni panel | İmza gönderilmedi. Dispatch blok 34960 kontrolünde peer sıfır. İlk işlem tek seferlik bind. Sonraki teknik izin, transfer, teslim, yatırım, dönüş ve cüzdana çekim için gerçek zincir kabulü açık. |
| Edge · 1280 ve 390 px · RPC/cüzdan fixture | Teknik seçim, cüzdan bağlama, imza önizlemesi, yanlış ağ, reddedilen işlem, süre dolumu, yeniden yükleme sonrası yoldaki pozisyon ve taşmasız görünüm doğrulandı. |
| Regresyon | 5 Node testi ve 10 Foundry testi geçti. |

Ekonomik değerlendirmede kaynakta kalmanın getirisi %0. Test havuzu için piyasa oranı ile maliyet, kur ve iki yönlü süre verisi eksik. Teknik mod açıkça seçildiğinde sabit 0,1 test USDC denenebilir. Aynı koşum için sabit kimlikli startQuoted çağrısı kullanılır. Kaynak cüzdan rezervi sözleşmeye iletilir. Yerel imza aracıyla aynı transferi ayrıca başlatmayın.

Her iki ağdaki Transition ve kaynak Withdrawn kayıtları pozisyon kimliğiyle birleştirilir. Yüz blokluk sorgular RPC limitine uyar. Her imza kendi ağına gönderilir. Teslimat başarısızlığı veya fallback durumunda Phase 8 makbuzu ve token hareketi ayrıca incelenmelidir. Son kabul, kaynak cüzdanında geri dönen bakiyeyle yapılacaktır.
