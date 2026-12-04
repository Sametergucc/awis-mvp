import {LivePanel} from './LivePanel';
import {createRoot} from 'react-dom/client';
import {Panel} from './Panel';
createRoot(document.getElementById('root')!).render(location.search==="?testnet"?<LivePanel/>:<><nav style={{padding:".5rem 5vw"}}><a href="?testnet">Fuji–Dispatch test ağına geç</a></nav><Panel/></>);

