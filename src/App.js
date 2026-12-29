import './App.css';
import { BrowserRouter } from 'react-router-dom';
import { ReloadOutlined } from '@ant-design/icons';
import { RouterNavigation } from './routers';
import { UiLoadingSpinner, UiToastNotification } from './components';
import { useSelector } from 'react-redux';
import { useTvRefresh } from './hooks/useTvRefresh';

function App() {
    const spinner = useSelector(state => state.isLoading?.loading);
    const { triggerRefresh } = useTvRefresh();

    return (
        <>
            <BrowserRouter>
                <UiLoadingSpinner spinning={spinner} />
                <RouterNavigation />
                {/* {openModal && <HardNotification isOpen={openModal} hardNotificationResult={hardResult} handleCloseNotification={handleCloseNotification} />} */}
            </BrowserRouter>
            <button
                type="button"
                className="tv-refresh-button"
                onClick={triggerRefresh}
                aria-label="Refresh app"
                title="Refresh (F5 / Red / 0)"
            >
                <ReloadOutlined aria-hidden="true" />
                <span>Refresh</span>
            </button>
            <UiToastNotification/>
        </>
    );
}

export default App;
