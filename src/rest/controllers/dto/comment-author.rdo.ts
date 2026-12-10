import { Expose } from 'class-transformer';

export class CommentAuthorRdo {
  @Expose()
  public name!: string;

  @Expose()
  public avatarUrl!: string;
}
