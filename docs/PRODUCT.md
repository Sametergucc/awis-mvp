# Hazine için yönlendirme MVP’si

İlk kullanıcı, yaklaşan ödeme tarihini ve o tarihte gerekecek stablecoin tutarını bilen tek bir Avalanche proje hazinesidir. Karar birimi, bir tutar ve bir son ödeme tarihidir.

## Kullanıcı yolculuğu

1. Ekip ödeme rezervini ve son ödeme tarihini belirler. Rezerv cüzdanda kalır.
2. Yalnızca kullanmayacağı tutarı kasaya ayırır. Teklif kaynakta kalma ile hedef havuza gidip geri dönmeyi aynı vade üzerinden karşılaştırır.
3. Ekip gidiş-dönüş masrafını, beklenen net farkı, veri zamanını ve paranın tahmini dönüşünü inceler. Veri yetersizse veya avantaj yoksa fonlar yerinde kalır.
4. İlk uygun tahsisi hazine imzalar. Sonraki işlemler için tek havuza toplam açık pozisyon limiti verebilir. Manuel kullanım her zaman mümkündür.
5. Hazine kaynakta, yolda ve hedefte bulunan bakiyeleri izler. Çıkışta paylar bozdurulur ve varlık kaynağa döner.
6. Hazine geri çeker ve fiilen dönen tutarı kendi cüzdanında görür.

## Kapsam ve başarı

Tek hazine, tek test stablecoini, iki test zinciri, tek havuz. Teknik başarı, her iki zincirin işlem kayıtlarıyla bir gidiş-dönüşü ve cüzdanın son bakiyesini uzlaştırmaktır. Ürün başarısı, ekibin gerçek bir ödeme takvimiyle taşıma veya kalma kararını gerekçelendirebilmesi ve tahminle gerçekleşeni karşılaştırabilmesidir. Pilot ölçümleri net getiri farkı, gerçekleşen toplam masraf, fiili dönüş süresi ve rezervin korunmasıdır. Fixture kazancı teknik demonstrasyon olarak etiketlenir.
