import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type OrderStatus = 'created' | 'allocated' | 'picked' | 'packed' | 'shipped' | 'cancelled';

@Entity('mock_orders')
@Index(['order_id', 'client_id'])
@Index(['status'])
export class MockOrder {
  @PrimaryGeneratedColumn('uuid')
  uuid: string;

  @Column({ type: 'varchar', length: 100 })
  client_id: string;

  @Column({ type: 'varchar', length: 100 })
  order_id: string;

  @Column({ type: 'varchar', length: 100 })
  customer_order_number: string;

  @Column({
    type: 'varchar',
    enum: ['created', 'allocated', 'picked', 'packed', 'shipped', 'cancelled'],
    default: 'created',
  })
  status: OrderStatus;

  @Column({ type: 'jsonb' })
  receiver_details: {
    name: string;
    email: string;
    phone: string;
    address1: string;
    address2?: string;
    postal_code: string;
    city: string;
    province: string;
    country_code: string;
  };

  @Column({ type: 'jsonb' })
  items: Array<{
    sku_id: string;
    description: string;
    quantity: number;
    price: number;
  }>;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  invoice_total: number;

  @Column({ type: 'varchar', length: 10 })
  currency: string;

  @Column({ type: 'varchar', length: 50 })
  shipping_preference: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  tracking_number: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  carrier: string;

  @Column({ type: 'timestamp', nullable: true })
  shipped_at: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
