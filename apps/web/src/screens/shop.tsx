import React, { useEffect, useMemo, useState } from 'react';
import { ApiError, messageOf, shopApi, type Cart, type CheckoutResult, type ShippingAddress, type Variant } from '../api';
import { Empty, Failed, Loading, Note, Pill, money, useAction, useLoad } from '../ui';

/* Products, cart and checkout from the ecommerce module. Checkout stops at the
   order: this demo never collects a card. */

const storage = {
  get: (key: string) => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string | null) => {
    try {
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch {
      /* the cart then lasts until the page is closed */
    }
  },
};

const emptyAddress: ShippingAddress = { name: '', line1: '', city: '', state: '', postalCode: '', country: 'US' };

export function Shop({ cartKey }: { cartKey: string }) {
  const key = `launch-clinic-cart-${cartKey}`;
  const catalog = useLoad(
    () =>
      shopApi.catalog().catch(error => {
        // The ecommerce routes are signed service-to-service calls; a sign-in token is refused.
        if (error instanceof ApiError && (error.status === 401 || error.status === 403))
          throw new ApiError(error.status, 'The shop is not open to the website yet. Its service only takes calls from other services.');
        throw error;
      }),
    [],
  );
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartError, setCartError] = useState('');
  const [busy, setBusy] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [address, setAddress] = useState(emptyAddress);
  const [checkingOut, setCheckingOut] = useState(false);
  const checkout = useAction<CheckoutResult>();

  useEffect(() => {
    const saved = storage.get(key);
    if (!saved) return;
    shopApi.getCart(saved).then(setCart, () => storage.set(key, null));
  }, [key]);

  const variants = useMemo(() => {
    const map = new Map<string, { variant: Variant; product: string }>();
    for (const product of catalog.data?.products ?? [])
      for (const variant of product.variants) map.set(variant.id, { variant, product: product.title });
    return map;
  }, [catalog.data]);

  const change = async (label: string, action: (cartId: string) => Promise<Cart>) => {
    setBusy(label);
    setCartError('');
    try {
      let id = cart?.id;
      if (!id) {
        id = (await shopApi.createCart()).id;
        storage.set(key, id);
      }
      setCart(await action(id));
      checkout.reset();
    } catch (error) {
      setCartError(messageOf(error));
    } finally {
      setBusy('');
    }
  };

  const lines = (cart?.items ?? []).map(item => ({ ...item, found: variants.get(item.variantId) }));
  const subtotal = lines.reduce((sum, line) => sum + (line.found?.variant.priceCents ?? 0) * line.quantity, 0);
  const done = checkout.result;

  return (
    <div className="screen">
      <div className="screen-head">
        <div>
          <h1>Shop</h1>
          <p className="muted">Things the clinic sells. Nothing is charged or shipped.</p>
        </div>
        <Pill tone="warn">Test mode</Pill>
      </div>

      <div className="split-view has-side">
        <div>
          {catalog.loading && !catalog.data && <Loading>Loading products…</Loading>}
          {catalog.error && <Failed message={catalog.error} retry={catalog.reload} />}
          {catalog.data && catalog.data.products.length === 0 && <Empty>The shop has no products yet.</Empty>}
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
                        className="ghost-btn"
                        disabled={Boolean(busy) || soldOut}
                        onClick={() => change(variant.id, id => shopApi.addItem(id, variant.id, 1))}
                      >
                        {soldOut ? 'Sold out' : busy === variant.id ? 'Adding…' : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="mock wide-mock" aria-label="Cart">
          <div className="panel-head">
            <span>{done ? 'Order' : 'Cart'}</span>
            <Pill tone="warn">Test mode</Pill>
          </div>

          {done ? (
            <>
              <div className="mock-row">
                <span>Items</span>
                <span className="grow" />
                <span className="mono">{money(done.order.subtotalCents)}</span>
              </div>
              <div className="mock-row">
                <span>Shipping</span>
                <span className="grow" />
                <span className="mono">{money(done.order.shippingCents)}</span>
              </div>
              <div className="mock-row">
                <span>Tax</span>
                <span className="grow" />
                <span className="mono">{money(done.order.taxCents)}</span>
              </div>
              <div className="mock-row total">
                <span>Order total</span>
                <span className="grow" />
                <span className="mono">{money(done.order.totalCents)}</span>
              </div>
              <Note tone="ok">Order created. It is waiting for payment, and the demo stops here: no card is charged.</Note>
              <div className="mock-note">Order {done.order.id.slice(0, 8)} · {done.order.status} · payment {done.payment.status}</div>
              <div className="row-actions">
                <span />
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    storage.set(key, null);
                    setCart(null);
                    setCheckingOut(false);
                    checkout.reset();
                  }}
                >
                  Start a new cart
                </button>
              </div>
            </>
          ) : (
            <>
              {lines.length === 0 && <Empty>Your cart is empty. Add something from the shop.</Empty>}
              {lines.map(line => (
                <div className="mock-row" key={line.variantId}>
                  <span className="clip">
                    {line.found ? line.found.product : 'Item'} <span className="muted">× {line.quantity}</span>
                  </span>
                  <span className="grow" />
                  <span className="mono">{line.found ? money(line.found.variant.priceCents * line.quantity) : ''}</span>
                  <button
                    type="button"
                    className="ghost-btn"
                    disabled={Boolean(busy) || checkout.busy}
                    aria-label={`Remove ${line.found?.product ?? 'item'}`}
                    onClick={() => change(`remove-${line.variantId}`, id => shopApi.removeItem(id, line.variantId))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {lines.length > 0 && (
                <div className="mock-row total">
                  <span>Subtotal</span>
                  <span className="grow" />
                  <span className="mono">{money(subtotal)}</span>
                </div>
              )}
              {cartError && <Note tone="bad">{cartError}</Note>}

              {lines.length > 0 && !checkingOut && (
                <div className="row-actions">
                  <span className="muted small">Tax and shipping are added at checkout.</span>
                  <button type="button" className="solid-btn" onClick={() => setCheckingOut(true)}>
                    Check out
                  </button>
                </div>
              )}
              {lines.length > 0 && checkingOut && cart && (
                <form
                  className="stack"
                  onSubmit={event => {
                    event.preventDefault();
                    void checkout.run(() => shopApi.checkout(cart.id, address));
                  }}
                >
                  <h3 className="block-title">Where to send it</h3>
                  <label>
                    Name
                    <input required autoComplete="name" value={address.name} onChange={event => setAddress({ ...address, name: event.target.value })} />
                  </label>
                  <label>
                    Street
                    <input required autoComplete="address-line1" value={address.line1} onChange={event => setAddress({ ...address, line1: event.target.value })} />
                  </label>
                  <div className="pair">
                    <label>
                      City
                      <input required autoComplete="address-level2" value={address.city} onChange={event => setAddress({ ...address, city: event.target.value })} />
                    </label>
                    <label>
                      State
                      <input required autoComplete="address-level1" maxLength={2} placeholder="CA" value={address.state} onChange={event => setAddress({ ...address, state: event.target.value.toUpperCase() })} />
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      ZIP code
                      <input required autoComplete="postal-code" value={address.postalCode} onChange={event => setAddress({ ...address, postalCode: event.target.value })} />
                    </label>
                    <label>
                      Country
                      <input required autoComplete="country" maxLength={2} value={address.country} onChange={event => setAddress({ ...address, country: event.target.value.toUpperCase() })} />
                    </label>
                  </div>
                  <div className="row-actions">
                    <span className="muted small">Test mode. No card is asked for.</span>
                    <button className="solid-btn" disabled={checkout.busy}>
                      {checkout.busy ? 'Placing order…' : 'Place test order'}
                    </button>
                  </div>
                  {checkout.error && <Note tone="bad">Checkout failed. {checkout.error}</Note>}
                </form>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
