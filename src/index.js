import React from 'react';
import ReactDOM from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import './styles/ui-system.css';
import App from './App';
import { Provider } from 'react-redux';
import StateToastProvider from './Components/Common/StateToast';
import { store } from './redux/store';
import { initSavedTheme } from './utils/themeEngine';
import reportWebVitals from './reportWebVitals';

// Initialize and apply saved enterprise theme prior to DOM mount
initSavedTheme();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Provider store={store}>
      <StateToastProvider>
        <App />
      </StateToastProvider>
    </Provider>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
