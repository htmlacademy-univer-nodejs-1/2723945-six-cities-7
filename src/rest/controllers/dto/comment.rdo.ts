import { Expose, Transform, Type } from 'class-transformer';
import { CommentAuthorRdo } from './comment-author.rdo.js';

export class CommentRdo {
  @Expose()
  @Transform(({ obj }) => obj._id.toString(), { toClassOnly: true })
  public id!: string;

  @Expose()
  public text!: string;

  @Expose()
  public rating!: number;

  @Expose()
  @Transform(({ obj }) => obj.createdAt, { toClassOnly: true })
  public publicationDate!: Date;

  @Expose()
  @Type(() => CommentAuthorRdo)
  public author!: CommentAuthorRdo;
}
