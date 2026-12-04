// src/pages/staff/MaterialMenu.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/useLanguage';
import { materialService } from '../../services/api';
import { toast } from 'react-toastify';
import './MaterialMenu.css';

const categoryLabels = {
  thermal_bag: 'Thermal Bag',
  packaging: 'Packaging',
  utensils: 'Utensils',
  container: 'Extra Container',
  other: 'Other',
};

const MaterialMenu = () => {
  const { hasRole } = useAuth();
  const { t } = useLanguage();
  const isDelivery = hasRole('delivery');
  const [materials, setMaterials] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestLoading, setRequestLoading] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [selections, setSelections] = useState({});
  const [activeSection, setActiveSection] = useState('menu');
  const [searchOrder, setSearchOrder] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    if (!isDelivery) return;
    loadMaterials();
    loadRequests();
  }, [isDelivery]);

  const loadMaterials = useCallback(async () => {
    try {
      const response = await materialService.getAll({ active: 'true' });
      const list = Array.isArray(response?.materials) ? response.materials : [];
      list.sort((a, b) => Number(b.quantityInStock || 0) - Number(a.quantityInStock || 0));
      setMaterials(list);
    } catch (error) {
      console.error('Error fetching materials:', error);
      toast.error(error.message || t('Failed to load material menu'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const stockStatus = (stock) => {
    const s = Number(stock || 0);
    if (s <= 0) return { label: t('Out of Stock'), class: 'out-of-stock' };
    if (s <= 5) return { label: t('Low Stock'), class: 'low-stock' };
    return { label: t('In Stock'), class: 'in-stock' };
  };

  const loadRequests = useCallback(async () => {
    try {
      const response = await materialService.getMyRequests({
        status: filterStatus !== 'all' ? filterStatus : undefined,
        orderNumber: searchOrder || undefined,
      });
      const list = Array.isArray(response?.requests) ? response.requests : [];
      setRequests(list);
    } catch (error) {
      console.error('Error fetching material requests:', error);
      toast.error(error.message || t('Failed to load material history'));
    }
  }, [filterStatus, searchOrder, t]);

  const changeQuantity = (materialId, delta) => {
    setSelections((current) => {
      const next = { ...current };
      const qty = (current[materialId] || 0) + delta;
      if (qty <= 0) {
        delete next[materialId];
      } else {
        next[materialId] = qty;
      }
      return next;
    });
  };

  const selectedItems = useCallback(() => {
    return Object.entries(selections).map(([materialId, quantity]) => {
      const material = materials.find((m) => m._id === materialId);
      return {
        materialId,
        materialName: material ? material.name : '',
        quantity,
      };
    });
  }, [selections, materials]);

  const totalItems = Object.values(selections).reduce((sum, q) => sum + q, 0);

  const placeRequest = async (e) => {
    e.preventDefault();
    if (!isDelivery) return;
    const items = selectedItems();
    if (!items.length) {
      toast.warning(t('Select at least one material'));
      return;
    }
    if (!orderNumber.trim()) {
      toast.warning(t('Order Number is required'));
      return;
    }

    setRequestLoading(true);
    try {
      await materialService.createRequest({
        materialId: items[0].materialId,
        quantity: items[0].quantity,
        orderNumber: orderNumber.trim(),
        notes,
      });
      // If multiple materials, record each as its own request
      for (let i = 1; i < items.length; i += 1) {
        await materialService.createRequest({
          materialId: items[i].materialId,
          quantity: items[i].quantity,
          orderNumber: orderNumber.trim(),
          notes,
        });
      }
      toast.success(t('Material request recorded'));
      setOrderNumber('');
      setNotes('');
      setSelections({});
      setActiveSection('history');
      loadRequests();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to record material request'));
    } finally {
      setRequestLoading(false);
    }
  };

  const cancelRequest = async (id) => {
    if (!window.confirm(t('Cancel this material request?'))) return;
    try {
      await materialService.cancelRequest(id);
      toast.success(t('Request cancelled'));
      loadRequests();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to cancel request'));
    }
  };

  const groupByOrder = (list) => {
    const groups = new Map();
    list.forEach((r) => {
      const key = r.orderNumber || '—';
      const group = groups.get(key) || [];
      group.push(r);
      groups.set(key, group);
    });
    return [...groups.entries()].map(([orderNumberKey, items]) => ({
      orderNumber: orderNumberKey,
      items: items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    }));
  };

  const statusLabel = (status) => {
    const labels = {
      pending: t('Pending'),
      fulfilled: t('Fulfilled'),
      returned: t('Returned'),
      cancelled: t('Cancelled'),
    };
    return labels[status] || status;
  };

  if (!isDelivery) {
    return null;
  }

  return (
    <div className="material-menu">
      <div className="material-header">
        <div>
          <h1 className="page-title">{t('Delivery Material Menu')}</h1>
          <p className="page-subtitle">
            {t('Request delivery materials for an order. Every request is linked to an Order Number.')}
          </p>
        </div>
        <nav className="material-nav">
          <button
            className={`nav-tab ${activeSection === 'menu' ? 'active' : ''}`}
            onClick={() => setActiveSection('menu')}
          >
            📦 {t('Material Menu')}
          </button>
          <button
            className={`nav-tab ${activeSection === 'history' ? 'active' : ''}`}
            onClick={() => setActiveSection('history')}
          >
            📜 {t('My Material History')}
          </button>
        </nav>
      </div>

      {activeSection === 'menu' && (
        <section className="material-menu-section">
          <div className="order-form-card">
            <h2>{t('Request Materials')}</h2>
            {loading ? (
              <div className="loading-state">{t('Loading material menu...')}</div>
            ) : materials.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📦</div>
                <h3>{t('No materials available')}</h3>
                <p>{t('No active delivery materials at the moment.')}</p>
              </div>
            ) : (
              <>
                <form onSubmit={placeRequest} className="request-form">
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('Order Number *')}</label>
                      <input
                        type="text"
                        value={orderNumber}
                        onChange={(e) => setOrderNumber(e.target.value)}
                        required
                        placeholder={t('e.g., 12345')}
                      />
                      <small className="form-hint">{t('Must be an existing order number')}</small>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>{t('Notes (optional)')}</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('Add notes...')}
                    />
                  </div>
                  <h3>{t('Select Materials')}</h3>
                  <div className="material-selection-grid">
                    {materials.map((material) => {
                      const stock = Number(material.quantityInStock || 0);
                      const status = stockStatus(stock);
                      const qty = selections[material._id] || 0;
                      const isOutOfStock = stock <= 0;
                      const atStockLimit = qty >= stock;
                      return (
                        <div key={material._id} className={`material-card ${isOutOfStock ? 'out-of-stock-card' : ''}`}>
                          <div className="material-info">
                            <strong>{material.name}</strong>
                            <span className="material-category">
                              {material.category === 'other' && material.customCategory ? material.customCategory : categoryLabels[material.category] || material.category}
                            </span>
                            <span className={`stock-badge ${status.class}`}>{status.label} ({stock})</span>
                            <span className="material-price">
                              {material.price && material.price > 0 ? `ETB ${Number(material.price).toFixed(2)} / unit` : t('Price not set')}
                            </span>
                          </div>
                          <div className="material-qty">
                            <button
                              type="button"
                              onClick={() => changeQuantity(material._id, -1)}
                              disabled={qty <= 0 || requestLoading || isOutOfStock}
                              aria-label={t('Remove one')}
                            >
                              −
                            </button>
                            <span className="qty-value">{qty}</span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(material._id, 1)}
                              disabled={requestLoading || isOutOfStock || atStockLimit}
                              aria-label={t('Add one')}
                            >
                              +
                            </button>
                          </div>
                          {isOutOfStock && (
                            <small className="out-of-stock-hint">{t('No stock available')}</small>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="request-summary">
                    <span>{t('Selected')}: {totalItems} {t('items')}</span>
                    <button
                      type="submit"
                      className="btn-submit"
                      disabled={!totalItems || !orderNumber.trim() || requestLoading}
                    >
                      {requestLoading ? t('Recording…') : t('Request Materials')}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>
      )}

      {activeSection === 'history' && (
        <section className="material-history-section">
          <div className="history-toolbar">
            <div className="search-wrap">
              <label>{t('Filter by Order Number')}</label>
              <input
                type="text"
                value={searchOrder}
                onChange={(e) => setSearchOrder(e.target.value)}
                placeholder={t('Search order number...')}
              />
            </div>
            <div className="status-filter">
              <label>{t('Status')}</label>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="all">{t('All')}</option>
                <option value="pending">{t('Pending')}</option>
                <option value="fulfilled">{t('Fulfilled')}</option>
                <option value="cancelled">{t('Cancelled')}</option>
                <option value="returned">{t('Returned')}</option>
              </select>
            </div>
            <button className="btn-refresh" onClick={loadRequests}>
              ↻
            </button>
          </div>

          {requests.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📭</div>
              <h3>{t('No material requests yet')}</h3>
              <p>{t('Your material requests will appear here, grouped by Order Number.')}</p>
            </div>
          ) : (
            <div className="order-groups">
              {groupByOrder(requests).map((group) => (
                <div key={group.orderNumber} className="order-group">
                  <div className="order-group-header">
                    <span className="order-number-label">#{t('Order')} {group.orderNumber}</span>
                    <span className="order-item-count">{group.items.length} {t('items')}</span>
                  </div>
                  <div className="material-table">
                    <table>
                      <thead>
                        <tr>
                          <th>{t('Material')}</th>
                          <th>{t('Category')}</th>
                          <th>{t('Qty')}</th>
                          <th>{t('Unit Price')}</th>
                          <th>{t('Requested At')}</th>
                          <th>{t('Status')}</th>
                          <th>{t('Action')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((r) => (
                          <tr key={r._id}>
                            <td>{r.materialName || r.name}</td>
                            <td>{r.materialCategory === 'other' && r.customCategory ? r.customCategory : categoryLabels[r.materialCategory] || r.materialCategory || '—'}</td>
                            <td>{r.quantity}</td>
                            <td>ETB {Number(r.unitPrice || 0).toFixed(2)}</td>
                            <td>{new Date(r.createdAt).toLocaleString()}</td>
                            <td>
                              <span className={`status-badge status-${r.status}`}>
                                {statusLabel(r.status)}
                              </span>
                            </td>
                            <td>
                              {r.status === 'pending' && (
                                <button
                                  className="btn-cancel-sm"
                                  onClick={() => cancelRequest(r._id)}
                                >
                                  {t('Cancel')}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default MaterialMenu;
