import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersDb } from '../../db/users.db';

interface JwtPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private usersDb: UsersDb) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET || 'your_jwt_secret_key_change_in_production',
    });
  }

  async validate(payload: JwtPayload) {
    const user = this.usersDb.findById(payload.sub);
    if (!user) {
      return null;
    }
    return { id: user.id, email: user.email };
  }
}
