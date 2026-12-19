import { Model } from 'mongoose';
import { injectable } from 'inversify';
import { CommentEntity, CommentModel } from '../models/index.js';
import { MongoRepository } from './mongo.repository.js';

@injectable()
export class CommentRepository extends MongoRepository<CommentEntity> {
  constructor() {
    super(CommentModel as unknown as Model<CommentEntity>);
  }

  public async findByOfferId(offerId: string): Promise<CommentEntity[]> {
    return this.model
      .find({ offer: offerId })
      .populate('author', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .exec() as Promise<CommentEntity[]>;
  }

  public async findAllByOfferId(offerId: string): Promise<CommentEntity[]> {
    return this.model
      .find({ offer: offerId })
      .exec() as Promise<CommentEntity[]>;
  }

  public async findByIdWithAuthor(id: string): Promise<CommentEntity | null> {
    return this.model
      .findById(id)
      .populate('author', 'name avatarUrl')
      .exec() as Promise<CommentEntity | null>;
  }

  public async deleteByOfferId(offerId: string): Promise<void> {
    await this.model.deleteMany({ offer: offerId }).exec();
  }
}
