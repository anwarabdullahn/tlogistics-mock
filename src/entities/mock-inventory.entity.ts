import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('mock_inventory')
@Index(['sku_id', 'client_id'])
export class MockInventory {
  @PrimaryGeneratedColumn('uuid')
  uuid: string;

  @Column({ type: 'varchar', length: 100 })
  client_id: string;

  @Column({ type: 'varchar', length: 100 })
  sku_id: string;

  @Column({ type: 'varchar', length: 255 })
  description: string;

  @Column({ type: 'int' })
  qty_on_hand: number;

  @Column({ type: 'int' })
  qty_allocated: number;

  @Column({ type: 'float', nullable: true })
  pallet_weight: number;

  @Column({ type: 'float', nullable: true })
  pallet_height: number;

  @Column({ type: 'float', nullable: true })
  pallet_width: number;

  @Column({ type: 'float', nullable: true })
  pallet_depth: number;

  @Column({ type: 'varchar', length: 50, default: 'kilogram' })
  weight_unit: string;

  @Column({ type: 'varchar', length: 50, default: 'meter' })
  dimension_unit: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
