import { Provider } from 'react-redux';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { store } from './store/index.js';
import { AuthProvider } from './context/AuthContext.jsx';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute, GuestRoute } from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import RestaurantsPage from './pages/RestaurantsPage.jsx';
import RestaurantDetailPage from './pages/RestaurantDetailPage.jsx';
import MyOrdersPage from './pages/MyOrdersPage.jsx';
import CreateOrderPage from './pages/CreateOrderPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import AdminRestaurantsPage from './pages/AdminRestaurantsPage.jsx';
import AdminRestaurantPage from './pages/AdminRestaurantPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import './index.css';

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route index element={<RestaurantsPage />} />
                <Route path="restaurants/:id" element={<RestaurantDetailPage />} />
                <Route path="orders" element={<MyOrdersPage />} />
                <Route path="orders/new" element={<CreateOrderPage />} />
                <Route path="orders/:id" element={<OrderDetailPage />} />
                <Route element={<ProtectedRoute adminOnly />}>
                  <Route path="admin/restaurants" element={<AdminRestaurantsPage />} />
                  <Route path="admin/restaurants/:id" element={<AdminRestaurantPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </Provider>
  );
}
