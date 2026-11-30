import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  IndianRupee,
  Package,
  ReceiptText,
  Users,
} from 'lucide-react';
import { ConfirmCommandSheet } from './components/ConfirmCommandSheet.jsx';
import { CustomersTab } from './components/CustomersTab.jsx';
import { InvoicesTab } from './components/InvoicesTab.jsx';
import { LandingPage } from './components/LandingPage.jsx';
import { StockTab } from './components/StockTab.jsx';
import { VoiceDock } from './components/VoiceDock.jsx';
import {
  addCustomer,
  addProduct,
  commitVerifiedPayload,
  fetchDashboardData,
  submitTextCommand,
  submitVoiceAudio,
  undoLastTransaction,
  updateCustomerPhone,
  updateProductDetails,
} from './lib/api.js';

export function App() {
  const [showApp, setShowApp] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches;
    return window.location.hash === '#app' || Boolean(isStandalone);
  });
  const [activeTab, setActiveTab] = useState('stock');
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState('');

  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [spokenReply, setSpokenReply] = useState('');
  const [sttProvider, setSttProvider] = useState(undefined);
  const [statusTone, setStatusTone] = useState('neutral');
  const [lastOrder, setLastOrder] = useState(null);
  const [lastOrderCustomer, setLastOrderCustomer] = useState(null);

  const [previewPayload, setPreviewPayload] = useState(null);
  const [previewCandidates, setPreviewCandidates] = useState([]);
  const [previewCustomer, setPreviewCustomer] = useState(null);
  const [activeLanguage, setActiveLanguage] = useState('auto');

  useEffect(() => {
    const onHashChange = () => {
      setShowApp(window.location.hash === '#app');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function openAppWorkspace() {
    window.location.hash = '#app';
    setShowApp(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToLanding() {
    window.history.replaceState(null, '', window.location.pathname);
    setShowApp(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const refreshData = useCallback(async () => {
    try {
      const data = await fetchDashboardData();
      setProducts(data.products);
      setCustomers(data.customers);
      setOrders(data.orders);
      setBackendError('');
    } catch (err) {
      setBackendError(err.message || 'Cannot connect to backend API');
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await refreshData();
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshData]);

  const handleVoiceResponse = useCallback(
    async (res) => {
      setTranscript(res.transcript || '');
      setSpokenReply(res.spoken_reply || '');
      if (res.stt_provider) setSttProvider(res.stt_provider);

      if (
        (res.status === 'PREVIEW_CONFIRM' || res.status === 'DISAMBIGUATE_CUSTOMER') &&
        res.pending_payload
      ) {
        setStatusTone('warning');
        setPreviewPayload(res.pending_payload);
        setPreviewCandidates(res.candidates ?? []);
        setPreviewCustomer(res.customer ?? null);
        return;
      }

      setPreviewPayload(null);
      setPreviewCandidates([]);
      setPreviewCustomer(null);

      if (res.status === 'SUCCESS') {
        setStatusTone('success');
        setLastOrder(res.order ?? null);
        setLastOrderCustomer(res.customer ?? res.order?.customer ?? null);
        await refreshData();
        if (res.order) setActiveTab('invoices');
      } else if (res.status === 'READ_ONLY_ANSWER') {
        setStatusTone('success');
        setLastOrder(null);
        setLastOrderCustomer(null);
      } else if (res.status === 'INSUFFICIENT_STOCK') {
        setStatusTone('warning');
        setLastOrder(null);
        setLastOrderCustomer(null);
      } else {
        setStatusTone('error');
        if (res.error_message) {
          setSpokenReply(`${res.spoken_reply} (${res.error_message})`);
        }
        setLastOrder(null);
        setLastOrderCustomer(null);
      }
    },
    [refreshData]
  );

  async function handleSubmitAudio(blob, language) {
    setActiveLanguage(language);
    setProcessing(true);
    try {
      const res = await submitVoiceAudio(blob, language, 'preview');
      await handleVoiceResponse(res);
    } catch (err) {
      setStatusTone('error');
      setSpokenReply(err.message || 'Voice request failed');
    } finally {
      setProcessing(false);
    }
  }

  async function handleSubmitText(text, language) {
    setActiveLanguage(language);
    setProcessing(true);
    try {
      const res = await submitTextCommand(text, language, 'preview');
      await handleVoiceResponse(res);
    } catch (err) {
      setStatusTone('error');
      setSpokenReply(err.message || 'Command request failed');
    } finally {
      setProcessing(false);
    }
  }

  async function handleReparseEditedText(editedText) {
    setProcessing(true);
    try {
      const res = await submitTextCommand(editedText, activeLanguage, 'preview');
      await handleVoiceResponse(res);
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmVerifiedPayload(verifiedPayload) {
    setProcessing(true);
    try {
      const res = await commitVerifiedPayload(verifiedPayload);
      await handleVoiceResponse(res);
    } finally {
      setProcessing(false);
    }
  }

  async function handleUndoLast() {
    setProcessing(true);
    try {
      const res = await undoLastTransaction();
      setTranscript('Undo last transaction');
      setSpokenReply(res.spoken_reply);
      setStatusTone(res.success ? 'warning' : 'error');
      setLastOrder(null);
      setLastOrderCustomer(null);
      if (res.success) await refreshData();
    } catch (err) {
      setStatusTone('error');
      setSpokenReply(err.message || 'Undo failed');
    } finally {
      setProcessing(false);
    }
  }

  const lowStockCount = products.filter(
    (p) => p.stock_quantity <= p.low_stock_threshold
  ).length;
  const totalUdhaarPending = customers.reduce(
    (sum, c) => (c.signed_balance < 0 ? sum + Math.abs(c.signed_balance) : sum),
    0
  );

  if (!showApp) {
    return <LandingPage onGetStarted={openAppWorkspace} />;
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 pb-52 shadow-xs">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-teal-800 px-4 pb-3 pt-4 text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight">KhataBol</h1>
              <span className="rounded-full bg-teal-600/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-100 ring-1 ring-teal-400/40">
                MongoDB
              </span>
            </div>
            <p className="text-[11px] text-teal-100/90">
              Voice Inventory &amp; Udhaar Khata
            </p>
          </div>

          <button
            type="button"
            onClick={backToLanding}
            className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-left backdrop-blur-xs"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-100">
                Stock Alerts
              </div>
              <div className="text-base font-extrabold text-white">
                {lowStockCount} {lowStockCount === 1 ? 'Item' : 'Items'}
              </div>
            </div>
            <AlertTriangle
              className={`h-5 w-5 ${
                lowStockCount > 0 ? 'text-amber-300' : 'text-teal-200/70'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-left backdrop-blur-xs"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-100">
                Total Udhaar
              </div>
              <div className="text-base font-extrabold text-white">
                ₹{totalUdhaarPending.toLocaleString('en-IN')}
              </div>
            </div>
            <IndianRupee className="h-5 w-5 text-red-200" />
          </button>
        </div>

        <nav className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-teal-900/55 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'stock'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-teal-100 hover:bg-white/10'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Stock ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'customers'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-teal-100 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Customers ({customers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
              activeTab === 'invoices'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-teal-100 hover:bg-white/10'
            }`}
          >
            <ReceiptText className="h-3.5 w-3.5" />
            <span>Invoices ({orders.length})</span>
          </button>
        </nav>
      </header>

      <main className="p-3.5">
        {backendError && (
          <div className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">
            Backend offline ({backendError}). Start the server with{' '}
            <code className="rounded bg-red-100 px-1 py-0.5">cd backend &amp;&amp; npm run dev</code>.
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : activeTab === 'stock' ? (
          <StockTab
            products={products}
            onAddProduct={async (input) => {
              await addProduct(input);
              await refreshData();
            }}
            onUpdateProduct={async (productId, patch) => {
              await updateProductDetails(productId, patch);
              await refreshData();
            }}
          />
        ) : activeTab === 'customers' ? (
          <CustomersTab
            customers={customers}
            orders={orders}
            onUpdatePhone={async (id, phone) => {
              await updateCustomerPhone(id, phone);
              await refreshData();
            }}
            onAddCustomer={async (input) => {
              await addCustomer(input);
              await refreshData();
            }}
          />
        ) : (
          <InvoicesTab orders={orders} customers={customers} />
        )}
      </main>

      <ConfirmCommandSheet
        open={previewPayload !== null}
        initialPayload={previewPayload}
        candidates={previewCandidates}
        matchedCustomer={previewCustomer}
        sttProvider={sttProvider}
        products={products}
        customers={customers}
        busy={processing}
        onReparseText={handleReparseEditedText}
        onConfirm={handleConfirmVerifiedPayload}
        onCancel={() => {
          setPreviewPayload(null);
          setPreviewCandidates([]);
          setPreviewCustomer(null);
          setSpokenReply('Cancelled before saving. Nothing was changed.');
          setStatusTone('neutral');
        }}
      />

      <VoiceDock
        processing={processing}
        transcript={transcript}
        spokenReply={spokenReply}
        sttProvider={sttProvider}
        statusTone={statusTone}
        lastOrder={lastOrder}
        lastOrderCustomer={lastOrderCustomer}
        onSubmitAudio={handleSubmitAudio}
        onSubmitText={handleSubmitText}
        onUndoLast={handleUndoLast}
      />
    </div>
  );
}

export default App;
