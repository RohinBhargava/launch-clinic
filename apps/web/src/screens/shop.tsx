import React, { useMemo, useState } from 'react';
import { messageOf, shopApi, type Cart, type Variant } from '../api';
import { Empty, Failed, Loading, Note, Pill, money, useLoad } from '../ui';

/* Products and the signed-in person's cart, from the ecommerce module.
   Checkout is switched off in this demo, so the flow ends at the cart. */

export function Shop() {
  const catalog = useLoad(() => shopApi.catalog(), []);
  const saved = useLoad(() => shopApi.getCart(), []);
  const [changed, setChanged] = useState<Cart | null>(null);
  const [cartError, setCartError] = useState('');
  const [busy, setBusy] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({});
  const cart = changed ?? saved.data ?? null;

  const variants = useMemo(() => {
    const map = new Map<string, { variant: Variant; product: string; options: number }>();
    for (const product of catalog.data?.products ?? [])
      for (const variant of product.variants)
        map.set(variant.id, { variant, product: product.title, options: product.variants.length });
    return map;
  }, [catalog.data]);

  const change = async (label: string, action: () => Promise<Cart>) => {
    setBusy(label);
    setCartError('');
    try {
      setChanged(await action());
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
      <div className="screen-head">
        <div>
          <h1>Shop</h1>
          <p className="muted">Things the clinic sells. Nothing is charged or shipped.</p>
        </div>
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
                        onClick={() => change(variant.id, () => shopApi.addItem(variant.id, 1))}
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
            <span>Your cart</span>
            <Pill tone="warn">Test mode</Pill>
          </div>
          {saved.loading && !cart && <Loading>Loading your cart…</Loading>}
          {saved.error && !cart && <Failed message={saved.error} retry={saved.reload} />}
          {cart && lines.length === 0 && <Empty>Your cart is empty. Add something from the shop.</Empty>}
          {lines.map(line => (
            <div className="mock-row" key={line.variantId}>
              <span className="clip">
                {line.found ? line.found.product : 'Item'}
                {line.found && line.found.options > 1 ? ` · ${line.found.variant.title}` : ''}{' '}
                <span className="muted">× {line.quantity}</span>
              </span>
              <span className="grow" />
              <span className="mono">{line.found ? money(line.found.variant.priceCents * line.quantity) : ''}</span>
              <button
                type="button"
                className="ghost-btn"
                disabled={Boolean(busy)}
                aria-label={`Remove ${line.found?.product ?? 'item'}`}
                onClick={() => change(`remove-${line.variantId}`, () => shopApi.removeItem(line.variantId))}
              >
                {busy === `remove-${line.variantId}` ? 'Removing…' : 'Remove'}
              </button>
            </div>
          ))}
          {lines.length > 0 && (
            <>
              <div className="mock-row total">
                <span>Subtotal</span>
                <span className="grow" />
                <span className="mono">{money(subtotal)}</span>
              </div>
              <div className="row-actions">
                <span />
                <button type="button" className="ghost-btn" disabled={Boolean(busy)} onClick={() => change('clear', () => shopApi.clearCart())}>
                  {busy === 'clear' ? 'Emptying…' : 'Empty cart'}
                </button>
              </div>
            </>
          )}
          {cartError && <Note tone="bad">{cartError}</Note>}
          <div className="mock-note">Test mode — checkout is off in this demo</div>
        </aside>
      </div>
    </div>
  );
}
