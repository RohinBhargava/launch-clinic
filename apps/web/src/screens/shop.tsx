import React, { useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { messageOf, shopApi, type Cart, type Order, type Variant } from '../api';
import { Empty, Failed, Loading, Note, Pill, dayOf, money, useLoad } from '../ui';
import { noteFailure } from '../failures';
import { ClinicsContext, PageHead } from '../shell';
import { useInSandbox } from '../sandboxBanner';

/* Products, the signed-in person's cart, paying and their orders, from the
   ecommerce module. Paying happens on Stripe's own page: "Pay" asks the
   service for an order and a page to pay it on, then sends the browser there.
   Stripe sends the person back here with ?paid=1 or ?cancelled=1. */

const orderWords: Record<string, { label: string; tone: 'ok' | 'warn' | 'bad' | 'plain' }> = {
  pending: { label: 'Waiting for payment', tone: 'warn' },
  paid: { label: 'Paid', tone: 'ok' },
  fulfilled: { label: 'Picked up', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'plain' },
  refunded: { label: 'Refunded', tone: 'plain' },
};

export function Shop() {
  // In a demo sandbox paying is off, and so is setting payments up.
  const inSandbox = useInSandbox(useContext(ClinicsContext));
  const catalog = useLoad(() => shopApi.catalog(), []);
  const saved = useLoad(() => shopApi.getCart(), []);
  const [changed, setChanged] = useState<Cart | null>(null);
  const [cartError, setCartError] = useState('');
  const [busy, setBusy] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({});
  const cart = changed ?? saved.data ?? null;
  const payments = useLoad(() => shopApi.paymentsStatus(), []);
  const orders = useLoad(() => shopApi.orders(), []);
  const [params, setParams] = useSearchParams();
  const cameBack = params.get('paid') ? 'paid' : params.get('cancelled') ? 'cancelled' : params.get('payments') ? 'setup' : '';
  const [settling, setSettling] = useState(cameBack === 'paid');

  // Back from Stripe after paying. Stripe tells the service a moment later, so
  // look a few times until the newest order shows as paid, then show the cart
  // the service emptied.
  useEffect(() => {
    if (cameBack !== 'paid') return;
    let stop = false;
    (async () => {
      for (let tries = 0; tries < 8 && !stop; tries += 1) {
        try {
          const latest = await shopApi.orders();
          if (latest[0] && latest[0].status !== 'pending') break;
        } catch (error) {
          noteFailure('order status check; trying again', error);
        }
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
      if (stop) return;
      setSettling(false);
      setChanged(null);
      saved.reload();
      orders.reload();
      catalog.reload();
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameBack]);

  // An order replaced because the basket changed is cancelled by the service;
  // it was never paid for, so it is not worth a line here.
  const shown = (orders.data ?? []).filter(order => order.status !== 'cancelled').slice(0, 5);

  const go = async (label: string, link: () => Promise<{ url?: string }>) => {
    setBusy(label);
    setCartError('');
    try {
      const { url } = await link();
      if (url) {
        window.location.assign(url);
        return; // leaving the page: keep the button busy
      }
      // No page to go to: the order was already paid.
      setParams({ paid: '1' });
    } catch (error) {
      setCartError(messageOf(error));
    }
    setBusy('');
  };

  const variants = useMemo(() => {
    const map = new Map<string, { variant: Variant; product: string; options: number }>();
    for (const product of catalog.data?.products ?? [])
      for (const variant of product.variants)
        map.set(variant.id, { variant, product: product.title, options: product.variants.length });
    return map;
  }, [catalog.data]);

  const [done, setDone] = useState('');
  const change = async (label: string, action: () => Promise<Cart>, message?: string) => {
    setBusy(label);
    setCartError('');
    setDone('');
    try {
      setChanged(await action());
      if (message) setDone(message);
    } catch (error) {
      setCartError(messageOf(error));
    } finally {
      setBusy('');
    }
  };

  const lines = (cart?.items ?? []).map(item => ({ ...item, found: variants.get(item.variantId) }));
  const subtotal = lines.reduce((sum, line) => sum + (line.found?.variant.priceCents ?? 0) * line.quantity, 0);

  return (
    <div className="screen">
      <PageHead
        shows="shop"
        title="Shop"
        lede="Things the clinic sells. You pay on Stripe’s page and pick up at the front desk. Test mode: no real money moves."
      />

      <div className="split-view has-side">
        <div>
          {catalog.loading && !catalog.data && <Loading>Loading products…</Loading>}
          {catalog.error && <Failed message={catalog.error} retry={catalog.reload} />}
          {catalog.data && catalog.data.products.length === 0 && <Empty>The shop has no products yet. They are added when the demo data is loaded.</Empty>}
          <div className="products">
            {(catalog.data?.products ?? []).map(product => {
              const variant = product.variants.find(option => option.id === picked[product.id]) ?? product.variants[0];
              const soldOut = variant?.stock === 0;
              const image = [...(product.images ?? [])].sort((a, b) => a.position - b.position)[0];
              return (
                <div className="tile small product" key={product.id}>
                  {image ? <img className="thumb" src={image.src} alt="" loading="lazy" /> : <div className="thumb" />}
                  <div>{product.title}</div>
                  {product.variants.length > 1 && (
                    <label>
                      <span className="sr-only">Option for {product.title}</span>
                      <select value={variant?.id} onChange={event => setPicked({ ...picked, [product.id]: event.target.value })}>
                        {product.variants.map(option => (
                          <option key={option.id} value={option.id}>
                            {option.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="product-foot">
                    <span className="mono muted">{variant ? money(variant.priceCents) : 'Not for sale'}</span>
                    {variant && (
                      <button
                        type="button"
                        className="btn"
                        disabled={Boolean(busy) || soldOut}
                        onClick={() => change(variant.id, () => shopApi.addItem(variant.id, 1), `Added ${product.title} to your cart.`)}
                      >
                        {soldOut ? 'Sold out' : busy === variant.id ? 'Adding…' : 'Add to cart'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="panel" aria-label="Cart">
          <div className="panel-head">
            <span>Your cart</span>
            <Pill tone="warn">Test mode</Pill>
          </div>
          {saved.loading && !cart && <Loading>Loading your cart…</Loading>}
          {saved.error && !cart && <Failed message={saved.error} retry={saved.reload} />}
          {cart && lines.length === 0 && <Empty>Your cart is empty. Press Add to cart on anything to put it here.</Empty>}
          {lines.map(line => (
            <div className="line" key={line.variantId}>
              <span className="clip">
                {line.found ? line.found.product : 'Item'}
                {line.found && line.found.options > 1 ? ` · ${line.found.variant.title}` : ''}{' '}
                <span className="muted">× {line.quantity}</span>
              </span>
              <span className="grow" />
              <span className="mono">{line.found ? money(line.found.variant.priceCents * line.quantity) : ''}</span>
              <button
                type="button"
                className="btn"
                disabled={Boolean(busy)}
                aria-label={`Remove ${line.found?.product ?? 'item'}`}
                onClick={() => change(`remove-${line.variantId}`, () => shopApi.removeItem(line.variantId), `Removed ${line.found?.product ?? 'the item'}.`)}
              >
                {busy === `remove-${line.variantId}` ? 'Removing…' : 'Remove'}
              </button>
            </div>
          ))}
          {lines.length > 0 && (
            <>
              <div className="line total">
                <span>Subtotal</span>
                <span className="grow" />
                <span className="mono">{money(subtotal)}</span>
              </div>
              <div className="row-actions">
                <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => change('clear', () => shopApi.clearCart(), 'Your cart is empty now.')}>
                  {busy === 'clear' ? 'Emptying…' : 'Empty cart'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(busy) || !payments.data?.ready}
                  onClick={() => go('pay', () => shopApi.checkout())}
                >
                  {busy === 'pay' ? 'Opening Stripe…' : 'Pay on Stripe'}
                </button>
              </div>
              <div className="fine">Tax is added on the next page. Pick up at the front desk.</div>
            </>
          )}
          {cameBack === 'paid' && (
            <Note tone="ok">{settling ? 'Thanks. Checking your payment…' : 'Payment received. Your order is below.'}</Note>
          )}
          {cameBack === 'cancelled' && <Note tone="bad">You left before paying. Nothing was charged, and your cart is still here.</Note>}
          {done && <Note tone="ok">{done}</Note>}
          {cartError && <Note tone="bad">{cartError}</Note>}
          {payments.data && !payments.data.ready && (
            <div className="fine">
              <div>{payments.data.reason ?? 'This clinic cannot take payments yet.'}</div>
              {inSandbox && (
                <div>
                  A real clinic sets up payments once: the owner opens a Stripe Connect link from the ForkLaunch portal and
                  connects the clinic’s Stripe account. This demo is already connected to a Stripe test account, so there is
                  nothing to set up here.
                </div>
              )}
              {!inSandbox && (
                <div className="row-actions">
                  <span />
                  <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => go('setup', () => shopApi.paymentsSetupLink())}>
                    {busy === 'setup' ? 'Opening Stripe…' : 'Set up payments'}
                  </button>
                </div>
              )}
            </div>
          )}
          {cameBack === 'setup' && payments.data?.ready && <Note tone="ok">Payments are set up. This clinic can take cards now.</Note>}

          <div className="panel-head">
            <span>Your orders</span>
          </div>
          {orders.loading && !orders.data && <Loading>Loading your orders…</Loading>}
          {orders.error && !orders.data && <Failed message={orders.error} retry={orders.reload} />}
          {orders.data && shown.length === 0 && <Empty>No orders yet. Pay for your cart and the order shows up here.</Empty>}
          {shown.map((order: Order) => {
            const words = orderWords[order.status] ?? { label: order.status, tone: 'plain' as const };
            const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <div className="line" key={order.id}>
                <span className="clip">
                  {count} {count === 1 ? 'item' : 'items'}
                  {order.createdAt ? <span className="muted"> · {dayOf(order.createdAt)}</span> : null}
                </span>
                <span className="grow" />
                <span className="mono">{money(order.totalCents)}</span>
                <Pill tone={words.tone}>{words.label}</Pill>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
