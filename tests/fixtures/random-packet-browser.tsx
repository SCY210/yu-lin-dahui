import {createRoot} from 'react-dom/client';
import Preview from './treasure-shop-preview';
createRoot(document.getElementById('root')!).render(<Preview mode={location.search.includes('member')?'member':'owner'}/>);
