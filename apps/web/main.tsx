import {LivePanel} from './LivePanel';
import {createRoot} from 'react-dom/client';
import {Panel} from './Panel';
import {UsdtYieldDemo} from './UsdtYieldDemo';
createRoot(document.getElementById('root')!).render(location.search==="?usdt"?<UsdtYieldDemo/>:location.search==="?testnet"?<LivePanel/>:<><nav style={{padding:".5rem 5vw"}}><a href="?testnet">Fuji–Dispatch test ağı</a> · <a href="?usdt">USDT getiri demosu</a></nav><Panel/></>);

