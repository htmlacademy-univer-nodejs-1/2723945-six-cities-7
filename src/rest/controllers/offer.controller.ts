import { Types } from 'mongoose';
import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import { inject, injectable } from 'inversify';
import { plainToInstance } from 'class-transformer';
import { StatusCodes } from 'http-status-codes';
import { Component } from '../../shared/types/index.js';
import { Logger } from '../../shared/libs/logger/index.js';
import { OfferService, UserService } from '../../shared/libs/services/index.js';
import { TokenService } from '../../shared/libs/auth/index.js';
import { Controller } from './controller.js';
import { Route } from './route.interface.js';
import { CreateOfferDto } from '../../shared/libs/services/dto/create-offer.dto.js';
import { UpdateOfferDto } from '../../shared/libs/services/dto/update-offer.dto.js';
import { City, CITY_NAMES } from '../../types/city.type.js';
import { OfferPreviewRdo } from './dto/offer-preview.dto.js';
import { OfferRdo } from './dto/offer.rdo.js';
import { OfferDocument } from '../../shared/libs/models/index.js';
import { ObjectIdMiddleware } from '../middleware/objectid.middleware.js';
import { ValidateDtoMiddleware } from '../middleware/validate-dto.middleware.js';
import { ExistMiddleware } from '../middleware/exist.middleware.js';
import { AuthMiddleware } from '../middleware/auth.middleware.js';
import { OptionalAuthMiddleware } from '../middleware/optional-auth.middleware.js';
import { HttpError } from '../filters/http-error.js';

@injectable()
export class OfferController extends Controller {
  private readonly premiumRouter: Router = Router();

  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.OfferService) private readonly offerService: OfferService,
    @inject(Component.UserService) private readonly userService: UserService,
    @inject(Component.TokenService) private readonly tokenService: TokenService,
  ) {
    super(logger);
  }

  public getPremiumRouter(): Router {
    this.premiumRouter.get(
      '/cities/:city/premium-offers',
      (req, res, next) => {
        new OptionalAuthMiddleware(this.tokenService, this.userService)
          .execute(req, res, next);
      },
      asyncHandler(async (req, res) => {
        const cityParam = req.params.city;

        if (!CITY_NAMES.includes(cityParam as City)) {
          throw new HttpError(
            StatusCodes.BAD_REQUEST,
            'Invalid city',
          );
        }

        const city = cityParam as City;
        const userId = res.locals.user?._id.toString();

        const offers = await this.offerService.findPremiumByCity(city, userId);

        const offersPreview = plainToInstance(
          OfferPreviewRdo,
          offers,
          { excludeExtraneousValues: true },
        );

        this.ok(res, offersPreview);
      }),
    );

    return this.premiumRouter;
  }

  public configureRoutes(): Route[] {
    return [
      {
        path: '/',
        method: 'get',
        middlewares: [
          new OptionalAuthMiddleware(this.tokenService, this.userService),
        ],
        handler: async (req, res) => {
          const countParam = req.query.count;
          let count: number | undefined;

          if (countParam !== undefined) {
            count = Number(countParam);

            if (!Number.isInteger(count) || count <= 0) {
              throw new HttpError(
                StatusCodes.BAD_REQUEST,
                'Count must be a positive integer',
              );
            }
          }

          const userId = res.locals.user?._id.toString();
          const offers = await this.offerService.findAll(count, userId);

          const offersPreview = plainToInstance(
            OfferPreviewRdo,
            offers,
            { excludeExtraneousValues: true },
          );

          this.ok(res, offersPreview);
        },
      },
      {
        path: '/',
        method: 'post',
        middlewares: [
          new AuthMiddleware(this.tokenService, this.userService),
          new ValidateDtoMiddleware(CreateOfferDto),
        ],
        handler: async (req, res) => {
          const offerData = req.body as CreateOfferDto;
          const userId = res.locals.user._id.toString();

          const offerDto: CreateOfferDto = {
            ...offerData,
            author: new Types.ObjectId(userId),
          };

          const offer = await this.offerService.create(offerDto);

          const offerWithFavorite = await this.offerService.findById(
            (offer as OfferDocument)._id.toString(),
            userId,
          );

          const offerRdo = plainToInstance(
            OfferRdo,
            offerWithFavorite,
            { excludeExtraneousValues: true },
          );

          this.created(res, offerRdo);
        },
      },
      {
        path: '/:offerId',
        method: 'get',
        middlewares: [
          new ObjectIdMiddleware(),
          new OptionalAuthMiddleware(this.tokenService, this.userService),
          new ExistMiddleware(this.offerService, 'offerId', 'offer'),
        ],
        handler: async (req, res) => {
          const offerId = req.params.offerId as string;
          const userId = res.locals.user?._id.toString();

          const offer = await this.offerService.findById(offerId, userId);

          const offerRdo = plainToInstance(
            OfferRdo,
            offer,
            { excludeExtraneousValues: true },
          );

          this.ok(res, offerRdo);
        },
      },
      {
        path: '/:offerId',
        method: 'patch',
        middlewares: [
          new AuthMiddleware(this.tokenService, this.userService),
          new ObjectIdMiddleware(),
          new ValidateDtoMiddleware(UpdateOfferDto),
          new ExistMiddleware(this.offerService, 'offerId', 'offer'),
        ],
        handler: async (req, res) => {
          const offerId = req.params.offerId as string;
          const offerData = req.body as UpdateOfferDto;
          const userId = res.locals.user._id.toString();
          const offer = res.locals.offer;

          if (offer.author.toString() !== userId) {
            throw new HttpError(
              StatusCodes.FORBIDDEN,
              'You cannot edit this offer',
            );
          }

          await this.offerService.update(offerId, offerData);

          const updatedOffer = await this.offerService.findById(offerId, userId);

          const offerRdo = plainToInstance(
            OfferRdo,
            updatedOffer,
            { excludeExtraneousValues: true },
          );

          this.ok(res, offerRdo);
        },
      },
      {
        path: '/:offerId',
        method: 'delete',
        middlewares: [
          new AuthMiddleware(this.tokenService, this.userService),
          new ObjectIdMiddleware(),
          new ExistMiddleware(this.offerService, 'offerId', 'offer'),
        ],
        handler: async (req, res) => {
          const offerId = req.params.offerId as string;
          const userId = res.locals.user._id.toString();
          const offer = res.locals.offer;

          if (offer.author.toString() !== userId) {
            throw new HttpError(
              StatusCodes.FORBIDDEN,
              'You cannot delete this offer',
            );
          }

          await this.offerService.delete(offerId);

          this.noContent(res);
        },
      },
    ];
  }
}
