import { EntityManager } from '@mikro-orm/core';
import { Inventory } from '../../persistence/entities/inventory.entity';
import { Product } from '../../persistence/entities/product.entity';
import { Variant } from '../../persistence/entities/variant.entity';

/**
 * Deletes a product together with everything derived from it: its variants
 * and their inventory rows. The base product service removes only the
 * product row, which left variants and stock behind that still showed up in
 * variant lists and stock lookups.
 */
export class ProductRemovalService {
  constructor(private readonly em: EntityManager) {}

  async deleteProduct(productId: string): Promise<{
    variantsDeleted: number;
    inventoryDeleted: number;
  }> {
    return this.em.transactional(async (em) => {
      const variants = await em.find(
        Variant,
        { productId },
        { fields: ['id'] }
      );
      const variantIds = variants.map((variant) => variant.id);
      const inventoryDeleted = variantIds.length
        ? await em.nativeDelete(Inventory, { variantId: { $in: variantIds } })
        : 0;
      const variantsDeleted = variantIds.length
        ? await em.nativeDelete(Variant, { id: { $in: variantIds } })
        : 0;
      await em.nativeDelete(Product, { id: productId });
      return { variantsDeleted, inventoryDeleted };
    });
  }
}
