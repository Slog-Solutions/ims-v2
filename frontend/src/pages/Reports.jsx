import usePagination from '../components/common/usePagination.jsx';
import './RegisterTypography.css';
import './Reports.css';
import fetchAllItems from '../api/fetchAllItems.js';
import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  BookOpen, CircleCheck, Download, Search,
  Grid, AlertTriangle
} from 'lucide-react';
import api from '../api/api.js';
import TableLoadingSkeleton from '../components/common/TableLoadingSkeleton.jsx';

const Reports = () => {
  const { user } = useSelector((state) => state.auth);
  const isMaster = user?.role === 'master';

  const [activeTab, setActiveTab] = useState('register'); // 'register' or 'ledger'
  const [establishments, setEstablishments] = useState([]);
  const [itemsList, setItemsList] = useState([]);

  // Selection filters
  const [selectedEst, setSelectedEst] = useState('');
  const [selectedItem, setSelectedItem] = useState('');

  // Data states
  const [inventoryList, setInventoryList] = useState([]);
  const [consolidatedData, setConsolidatedData] = useState(null);
  const [ledgerHistory, setLedgerHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const [stockFilter, setStockFilter] = useState('all');
  const [unit, setUnit] = useState('');

  const fetchInitialFilters = async () => {
    try {
      const [items, estRes] = await Promise.all([
        fetchAllItems(),
        isMaster ? api.get('/users') : Promise.resolve(null),
      ]);
      setItemsList(items);
      if (items.length) setSelectedItem(items[0]._id);

      // Master user needs the list of establishments
      if (isMaster) {
        if (estRes?.data.success) {
          const units = estRes.data.data.users.filter(u => u.role === 'establishment');
          setEstablishments(units);
          if (units.length > 0) {
            setSelectedEst(units[0]._id);
          }
        }
      } else {
        setSelectedEst(user._id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchInitialFilters();
  }, []);

  // Fetch Inventory for specific unit
  const fetchInventory = async () => {
    if (!selectedEst) return;
    try {
      setLoading(true);
      const res = await api.get(`/reports/inventory/${selectedEst}`);
      if (res.data.success) {
        setInventoryList(res.data.data.inventory);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Consolidated Master Grid
  const fetchConsolidated = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/consolidated');
      if (res.data.success) {
        setConsolidatedData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Ledger History
  const fetchLedger = async () => {
    if (!selectedItem || !selectedEst) return;
    try {
      setLoading(true);
      const res = await api.get('/reports/ledger', {
        params: { itemId: selectedItem, establishmentId: selectedEst }
      });
      if (res.data.success) {
        setLedgerHistory(res.data.data.history);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'register') {
      if (isMaster && selectedEst === 'consolidated') {
        fetchConsolidated();
      } else {
        fetchInventory();
      }
    } else if (activeTab === 'ledger') {
      fetchLedger();
    }
  }, [activeTab, selectedEst, selectedItem]);

  const handleExportExcel = () => {
    if (!selectedItem || !selectedEst) return;
    const token = localStorage.getItem('accessToken');
    const exportUrl = `${import.meta.env.VITE_API_URL || 'http://localhost:7000/api/v1'}/reports/export/excel?itemId=${selectedItem}&establishmentId=${selectedEst}&token=${token}`;
    window.open(exportUrl, '_blank');
  };

  const consolidated = selectedEst === 'consolidated';
  const records = consolidated ? consolidatedData?.report ?? [] : inventoryList;
  const units = [...new Set(records.map(row => row.item.unitOfIssue))].sort();
  const query = search.trim().toLowerCase();
  const filtered = records.filter(({ item, balance }) => {
    const below = balance < item.minStockLevel;
    return (!unit || unit === item.unitOfIssue)
      && (consolidated || stockFilter === 'all' || below === (stockFilter === 'low'))
      && (item.nomenclature.toLowerCase().includes(query) || item.ledgerFolio.toLowerCase().includes(query));
  });
  const register = usePagination(filtered, JSON.stringify([activeTab, selectedEst, search, stockFilter, unit]));
  const history = usePagination(ledgerHistory, JSON.stringify([activeTab, selectedEst, selectedItem]));

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="container-fluid py-2 register-page"
    >
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h1 className="dashboard-title">Ledgers & Reports Portal</h1>
          <p className="dashboard-subtitle">Review running stock registers, ledger sheets, and export official summaries</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="report-switch mb-3" role="group" aria-label="Report view">
        <button
          onClick={() => setActiveTab('register')}
          aria-pressed={activeTab === 'register'}
        >
          <Grid size={18} /> Stock Registers
        </button>
        <button
          onClick={() => {
            if (consolidated) setSelectedEst(establishments[0]?._id ?? '');
            setActiveTab('ledger');
          }}
          aria-pressed={activeTab === 'ledger'}
        >
          <BookOpen size={18} /> Ledger Sheet (Ledger Card)
        </button>
      </div>

      {activeTab === 'register' ? (
        <div className="card-farm ledger-panel">
          <div className="ledger-tools">
            <label className="ledger-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" className="form-control" value={search}
                aria-label="Search folio or nomenclature" placeholder="Search folio or nomenclature..."
                onChange={event => setSearch(event.target.value)} />
            </label>
            {!consolidated && (
              <div className="ledger-filters" role="group" aria-label="Stock level">
                {[['all', 'All Items'], ['ok', 'Serviceable'], ['low', 'Below Min Level']].map(([value, label]) => (
                  <button type="button" key={value} aria-pressed={stockFilter === value}
                    onClick={() => setStockFilter(value)}>{label}</button>
                ))}
              </div>
            )}
            <div className="ledger-selects">
              {isMaster && (
                <label>Establishment
                  <select className="form-select" value={selectedEst}
                    onChange={event => { setSelectedEst(event.target.value); setUnit(''); }}>
                    <option value="consolidated">Consolidated Center Grid</option>
                    {establishments.map(est => (
                      <option key={est._id} value={est._id}>{est.establishmentName}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>Unit
                <select className="form-select" value={unit} onChange={event => setUnit(event.target.value)}>
                  <option value="">All Units</option>
                  {units.map(value => <option key={value}>{value}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className="ledger-register">
            {loading ? (
              <TableLoadingSkeleton columns={6} />
            ) : selectedEst === 'consolidated' ? (
              // Consolidated Master Grid View
              <div className="table-responsive-farm">
                <table className="table table-hover glass-table align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Nomenclature</th>
                      <th>Folio</th>
                      <th>Unit</th>
                      {consolidatedData?.establishments.map(est => (
                        <th key={est._id} className="text-center" style={{ whiteSpace: 'normal', maxWidth: '100px' }}>
                          {est.name}
                        </th>
                      ))}
                      <th className="text-center bg-dark text-white fw-bold">Total Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!filtered.length ? (
                      <tr>
                        <td colSpan={5 + (consolidatedData?.establishments.length || 0)} className="text-center py-4 text-muted">
                          No matching stock records.
                        </td>
                      </tr>
                    ) : (
                      register.rows.map((row) => (
                        <tr key={row.item._id}>
                          <td><span className="fw-semibold text-success">{row.item.nomenclature}</span></td>
                          <td><span className="font-mono text-muted">{row.item.ledgerFolio}</span></td>
                          <td>{row.item.unitOfIssue}</td>
                          {consolidatedData.establishments.map(est => (
                            <td key={est._id} className="text-center fw-semibold">
                              {row.balances[est._id] !== undefined ? row.balances[est._id] : 0}
                            </td>
                          ))}
                          <td className="text-center bg-dark text-success fw-bold font-mono">{row.totalQty}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              // Individual Establishment Inventory Register
              <div className="table-responsive-farm">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Ledger Folio</th>
                      <th>Nomenclature</th>
                      <th>Unit of Issue</th>
                      <th className="text-center">Min Level</th>
                      <th className="text-center">Current Stock Balance</th>
                      <th>Remarks / Warnings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="text-center py-4 text-muted">No matching stock records.</td>
                      </tr>
                    ) : (
                      register.rows.map((inv) => {
                        const isLow = inv.balance < inv.item.minStockLevel;
                        return (
                          <tr key={inv.item._id}>
                            <td><span className="ledger-folio">{inv.item.ledgerFolio}</span></td>
                            <td className="ledger-name">
                              <strong>{inv.item.nomenclature}</strong>
                              {inv.item.description && <small title={inv.item.description}>{inv.item.description}</small>}
                            </td>
                            <td>{inv.item.unitOfIssue}</td>
                            <td className="text-center">{inv.item.minStockLevel}</td>
                            <td className="text-center">
                              <strong className={isLow ? 'ledger-low' : 'ledger-ok'}>{inv.balance}</strong>
                            </td>
                            <td>
                              <span className={isLow ? 'ledger-status ledger-low' : 'ledger-status ledger-ok'}>
                                {isLow ? <><AlertTriangle size={14} /> Stock Below Minimum Level</>
                                  : <><CircleCheck size={14} /> Serviceable / Sufficient</>}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {!loading && register.controls}
        </div>
      ) : (
        // Ledger tab
        <div className="d-flex flex-column gap-4">
          {/* Filters */}
          <div className="card-farm p-3 d-flex align-items-center gap-3 flex-wrap">
            {isMaster && (
              <div className="d-flex align-items-center gap-2 register-filter">
                <span className="text-muted">Establishment:</span>
                <select
                  className="form-select py-1.5 ps-3"
                  style={{ width: '220px' }}
                  value={selectedEst}
                  onChange={(e) => setSelectedEst(e.target.value)}
                >
                  {establishments.map(est => (
                    <option key={est._id} value={est._id}>{est.establishmentName}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="d-flex align-items-center gap-2 register-filter">
              <span className="text-muted">Nomenclature:</span>
              <select
                className="form-select py-1.5 ps-3"
                style={{ width: '280px' }}
                value={selectedItem}
                onChange={(e) => setSelectedItem(e.target.value)}
              >
                {itemsList.map(item => (
                  <option key={item._id} value={item._id}>{item.nomenclature} - {item.ledgerFolio}</option>
                ))}
              </select>
            </div>

            <button onClick={handleExportExcel} className="btn btn-outline-success d-flex align-items-center gap-2 rounded-3 py-1.5 ms-auto no-print">
              <Download size={15} /> Export Ledger Excel
            </button>
          </div>

          {/* Ledger History sheet */}
          <div className="card-farm glass-panel p-4">
            <h3 className="text-success mb-3 text-center" style={{ textDecoration: 'underline' }}>
              Ledger Card (Folio Record Sheets)
            </h3>

            {loading ? (
              <TableLoadingSkeleton columns={6} rows={6} />
            ) : (
              <div className="table-responsive-farm">
                <table className="table table-bordered glass-table align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="text-center" style={{ width: '50px' }}>S.No</th>
                      <th>Date</th>
                      <th>Voucher / Details</th>
                      <th className="text-center" style={{ width: '130px' }}>Receipt Qty (+)</th>
                      <th className="text-center" style={{ width: '130px' }}>Issue Qty (-)</th>
                      <th className="text-center" style={{ width: '150px' }}>Balance Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerHistory.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="text-center py-4 text-muted">No transactions recorded for this item.</td>
                      </tr>
                    ) : (
                      history.rows.map((tx, idx) => {
                        const isReceipt = tx.quantity > 0;
                        const isSeeding = tx.transactionType === 'seeding';
                        return (
                          <tr key={tx._id}>
                            <td className="text-center text-muted font-bold">{history.offset + idx + 1}</td>
                            <td>{new Date(tx.createdAt).toLocaleDateString('en-IN')}</td>
                            <td>
                              {isSeeding ? (
                                <span className="fw-semibold text-muted">Initial Seeding</span>
                              ) : (
                                <span className="fw-semibold">
                                  {tx.remarks || `${tx.transactionType.toUpperCase()} Voucher`} {tx.voucherId ? `(${tx.voucherId.voucherNo})` : ''}
                                </span>
                              )}
                            </td>
                            <td className="text-center text-success fw-bold font-mono">
                              {isReceipt && !isSeeding ? `+ ${tx.quantity}` : '-'}
                            </td>
                            <td className="text-center text-danger fw-bold font-mono">
                              {!isReceipt ? `- ${Math.abs(tx.quantity)}` : '-'}
                            </td>
                            <td className="text-center fw-bold font-mono" style={{ backgroundColor: 'rgba(92, 123, 87, 0.08)' }}>
                              {tx.closingBalance}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {!loading && history.controls}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default Reports;
