import { Migration } from '@mikro-orm/migrations';

export class Migration20261207230000 extends Migration {
  override async up(): Promise<void> {
    this.addSql('alter table "order" add column sandbox_checkout boolean not null default false');
  }

  override async down(): Promise<void> {
    this.addSql('alter table "order" drop column sandbox_checkout');
  }
}
