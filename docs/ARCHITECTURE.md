# Mimari kararlar

- Tek Git deposu ve kökte bir npm kilit dosyası kullanılır. Node 22.15.1 ve npm 10.9.2 referans ortamıdır. npm paketlerinin doğrudan sürümleri package.json içinde tam sürümdür.
- apps/web, TypeScript ve React/Vite ile rota durumunu gösterir. services içindeki rota kaydı panel ve salt okunur viem denetimi tarafından paylaşılır. RPC kimlik bilgileri tarayıcı paketine aktarılmaz.
- Faz 2 için Foundry v1.5.1 yerel kurulumla aynı sürümde CI’a sabitlendi. Solidity 0.8.30, Cancun ve OpenZeppelin 5.4.0 kullanılır. Yerel kasa testleri ana test komutuna dahildir.
- CI temiz kurulum, TypeScript kontrolü, üretim derlemesi ve HTTP başlangıç testini çalıştırır. Dış ağların kullanılabilirliğine bağlı rota denetimi ayrı bir komuttur.
- EVM kimliği işlem zincirini, Warp blockchain ID ise ICM eşini tanımlar. Rota kaydı Faz 1’de salt okunurdur. Havuz adresi ve aktarım kanıtı açıkken işlem yürütme kapalıdır.
