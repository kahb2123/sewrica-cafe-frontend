// src/pages/admin/tabs/MaterialTab.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/useLanguage';
import { materialService, PERMISSIONS } from '../../../services/api';
import { toast } from 'react-toastify';
import Pagination from '../../../components/Pagination';
import usePagination from '../../../hooks/usePagination';
import PermissionGate from '../../../components/PermissionGate';
import './MaterialTab.css';

const categoryLabels = {
  thermal_bag: 'Thermal Bag',
  packaging: 'Packaging',
  utensils: 'Utensils',
  container: 'Extra Container',
  other: 'Other',
};

const MaterialTab = () => {
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'other',
    customCategory: '',
    price: '',
    quantityInStock: '',
    isActive: true,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const categoryOptions = [
    { value: 'thermal_bag', label: t(categoryLabels.thermal_bag) },
    { value: 'packaging', label: t(categoryLabels.packaging) },
    { value: 'utensils', label: t(categoryLabels.utensils) },
    { value: 'container', label: t(categoryLabels.container) },
    { value: 'other', label: t(categoryLabels.other) },
  ];

  const fetchMaterials = useCallback(async () => {
    try {
      setLoading(true);
      const response = await materialService.getAll({ search: activeSearch || undefined });
      const list = Array.isArray(response?.materials) ? response.materials : [];
      setMaterials(list);
    } catch (error) {
      console.error('Error fetching materials:', error);
      toast.error(error.message || t('Failed to load materials'));
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  }, [t, activeSearch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!user || user.role !== 'admin') {
      toast.error(t('Admin access required'));
      return;
    }
    fetchMaterials();
  }, [isAuthenticated, user, fetchMaterials, t]);

  const resetForm = () => {
    setEditing(null);
    setFormData({
      name: '',
      description: '',
      category: 'other',
      customCategory: '',
      price: '',
      quantityInStock: '',
      isActive: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error(t('Enter a material name'));
      return;
    }
    const price = formData.price.trim() === '' ? 0 : Number(formData.price);
    const quantity = Number(formData.quantityInStock);
    if (Number.isNaN(price) || price < 0) {
      toast.error(t('Enter a valid price'));
      return;
    }
    if (Number.isNaN(quantity) || quantity < 0) {
      toast.error(t('Enter a valid quantity'));
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        category: formData.category,
        customCategory: formData.category === 'other' ? formData.customCategory.trim() : '',
        price,
        quantityInStock: quantity,
        isActive: formData.isActive,
      };

      if (editing) {
        await materialService.update(editing._id, payload);
        toast.success(t('Material updated successfully'));
      } else {
        await materialService.create(payload);
        toast.success(t('Material created successfully'));
      }
      setShowForm(false);
      resetForm();
      fetchMaterials();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to save material'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (material) => {
    try {
      await materialService.toggle(material._id);
      toast.success(
        t(`Material ${material.isActive ? 'disabled' : 'enabled'}`)
      );
      fetchMaterials();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to toggle material'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('Are you sure you want to delete this material?'))) return;
    setDeletingId(id);
    try {
      await materialService.delete(id);
      toast.success(t('Material deleted successfully'));
      fetchMaterials();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to delete material'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (material) => {
    setEditing(material);
    setFormData({
      name: material.name || '',
      description: material.description || '',
      category: material.category || 'other',
      customCategory: material.customCategory || '',
      price: material.price != null ? material.price : '',
      quantityInStock: material.quantityInStock != null ? material.quantityInStock : '',
      isActive: material.isActive !== undefined ? material.isActive : true,
    });
    setShowForm(true);
  };

  const filteredMaterials = materials.filter((m) => {
    const text = [m.name, m.description, m.category]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return text.includes(activeSearch.toLowerCase());
  });
  const materialPagination = usePagination(filteredMaterials, 10, activeSearch);

  const handleSearch = (e) => {
    e.preventDefault();
    setActiveSearch(searchTerm.trim());
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>{t('Loading materials...')}</p>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return null;
  }

  return (
    <div className="material-tab">
      <div className="tab-header">
        <div>
          <p className="eyebrow">{t('Delivery materials')}</p>
          <h1 className="page-title">{t('Material Management')}</h1>
          <p className="page-subtitle">
            {t('Manage delivery bags, packaging, utensils, and containers staff can request for orders.')}
          </p>
        </div>
        <PermissionGate permission={PERMISSIONS.MATERIALS_MANAGE} fallback={null}>
          <button className="btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>
            <span aria-hidden="true">+</span> {t('Add Material')}
          </button>
        </PermissionGate>
      </div>

      <div className="material-toolbar">
        <form className="menu-search" onSubmit={handleSearch} role="search">
          <label htmlFor="material-search-input">{t('Search materials')}</label>
          <div className="search-input-wrap">
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              id="material-search-input"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Search by name, description, or category')}
            />
            {searchTerm && (
              <button
                type="button"
                className="clear-search"
                onClick={() => { setSearchTerm(''); setActiveSearch(''); }}
                aria-label={t('Clear search')}
              >
                ×
              </button>
            )}
          </div>
          <button className="search-button" type="submit">{t('Search')}</button>
        </form>
        <span className="menu-count">
          {activeSearch
            ? `${filteredMaterials.length} ${t(filteredMaterials.length === 1 ? 'result' : 'results')}`
            : `${materials.length} ${t('materials')}`}
        </span>
      </div>

      {showForm && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) { setShowForm(false); resetForm(); } }}>
          <div className="modal-content menu-form-modal">
            <h2>{t(editing ? 'Edit Material' : 'Add New Material')}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>{t('Material Name *')}</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder={t('e.g., Thermal Delivery Bag')}
                />
              </div>

              <div className="form-group">
                <label>{t('Description')}</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                  placeholder={t('Describe the material...')}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t('Category *')}</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                  >
                    <option value="">{t('Select Category')}</option>
                    {categoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                {formData.category === 'other' && (
                  <div className="form-group">
                    <label>{t('Custom Category Name *')}</label>
                    <input
                      type="text"
                      value={formData.customCategory}
                      onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                      placeholder={t('Enter custom category...')}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label>{t('Price per unit (ETB)')}</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>{t('Quantity in Stock *')}</label>
                <input
                  type="number"
                  value={formData.quantityInStock}
                  onChange={(e) => setFormData({ ...formData, quantityInStock: e.target.value })}
                  required
                  min="0"
                  placeholder="0"
                />
              </div>

              <div className="checkbox-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  />
                  {t(formData.isActive ? 'Active' : 'Disabled')}
                </label>
              </div>

              <div className="modal-actions">
                <button type="submit" className="btn-save" disabled={isSubmitting}>
                  {isSubmitting ? t('Saving...') : (editing ? t('Update') : t('Create'))}
                </button>
                <button type="button" className="btn-cancel" onClick={() => { setShowForm(false); resetForm(); }}>
                  {t('Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!materials.length ? (
        <div className="empty-state">
          <div className="empty-icon">📦</div>
          <h3>{t('No Materials Yet')}</h3>
          <p>{t('Add your first delivery material.')}</p>
          <PermissionGate permission={PERMISSIONS.MATERIALS_MANAGE} fallback={null}>
            <button className="btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>
              + {t('Add Your First Material')}
            </button>
          </PermissionGate>
        </div>
      ) : !filteredMaterials.length ? (
        <div className="empty-state search-empty-state">
          <div className="empty-icon">⌕</div>
          <h3>{t('No matching materials')}</h3>
          <p>{t('Try a different name, description, or category.')}</p>
          <button className="btn-secondary" onClick={() => { setSearchTerm(''); setActiveSearch(''); }}>
            {t('Clear Search')}
          </button>
        </div>
      ) : (
        <div className="materials-grid">
          {materialPagination.pageItems.map((material) => (
            <div key={material._id} className="material-card">
              <div className="material-header">
                <div className="material-info">
                  <h3>{material.name}</h3>
                  {material.description && <p className="material-description">{material.description}</p>}
                  <span className={`material-badge ${material.isActive ? 'active' : 'disabled'}`}>
                    {material.isActive ? t('Active') : t('Disabled')}
                  </span>
                  <span className="material-category">
                    {material.category === 'other' && material.customCategory ? material.customCategory : categoryLabels[material.category] || material.category}
                  </span>
                </div>
                <div className="material-meta">
                  <span className="material-price">
                    {material.price && material.price > 0 ? `ETB ${Number(material.price).toFixed(2)}` : t('Price not set')}
                  </span>
                  <span className="material-stock">
                    {t('Stock')}: {material.quantityInStock}
                  </span>
                </div>
              </div>
              <div className="material-actions">
                <PermissionGate permission={PERMISSIONS.MATERIALS_MANAGE} fallback={null}>
                  <button
                    className={`btn-toggle ${material.isActive ? 'disable' : 'enable'}`}
                    onClick={() => handleToggle(material)}
                    disabled={isSubmitting || deletingId === material._id}
                  >
                    {material.isActive ? t('Disable') : t('Enable')}
                  </button>
                  <button className="btn-edit" onClick={() => handleEdit(material)}>
                    {t('Edit')}
                  </button>
                  <button className="btn-delete" onClick={() => handleDelete(material._id)} disabled={deletingId === material._id}>
                    {t('Delete')}
                  </button>
                </PermissionGate>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination
        currentPage={materialPagination.currentPage}
        pageSize={materialPagination.pageSize}
        totalItems={materialPagination.totalItems}
        onPageChange={materialPagination.setPage}
      />
    </div>
  );
};

export default MaterialTab;
