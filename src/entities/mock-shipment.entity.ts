import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type ShipmentStatus = 'awaiting_pickup' | 'in_transit' | 'delivered' | 'failed';

@Entity('mock_shipments')
@Index(['order_id', 'client_id'])
@Index(['tracking_number'])
export class MockShipment {
  @PrimaryGeneratedColumn('uuid')
  uuid: string;

  @Column({ type: 'varchar', length: 100 })
  client_id: string;

  @Column({ type: 'varchar', length: 100 })
  order_id: string;

  @Column({ type: 'varchar', length: 100 })
  tracking_number: string;

  @Column({ type: 'varchar', length: 100 })
  carrier: string;

  @Column({
    type: 'varchar',
    enum: ['awaiting_pickup', 'in_transit', 'delivered', 'failed'],
    default: 'awaiting_pickup',
  })
  status: ShipmentStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  tracking_url: string;

  @Column({ type: 'float', nullable: true })
  weight: number;

  @Column({ type: 'varchar', length: 50, default: 'kilogram' })
  weight_unit: string;

  @Column({ type: 'jsonb', nullable: true })
  dimensions: {
    height: number;
    width: number;
    depth: number;
  };

  @Column({ type: 'varchar', length: 50, default: 'cm' })
  dimension_unit: string;

  @Column({ type: 'timestamp', nullable: true })
  pickup_at: Date;

  @Column({ type: 'timestamp', nullable: true })
  delivered_at: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
