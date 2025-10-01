import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserDto } from './dto/user.dto';
import { UsersDb } from '../db/users.db';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private usersDb: UsersDb,
  ) {}

  /**
   * Register a new user
   */
  async register(registerDto: RegisterDto): Promise<{ user: UserDto }> {
    const { name, email, password } = registerDto;

    // Check if user already exists
    const existingUser = this.usersDb.findByEmail(email);
    if (existingUser) {
      throw new BadRequestException('Email already in use');
    }

    // Hash the password with bcrypt
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user in database
    const user = this.usersDb.create({
      name,
      email,
      password: hashedPassword,
    });

    // Return user DTO (without password)
    return {
      user: this.mapUserToDto(user),
    };
  }

  /**
   * Login user and return JWT token
   */
  async login(
    loginDto: LoginDto,
  ): Promise<{ access_token: string; user: UserDto }> {
    const { email, password } = loginDto;

    // Find user by email
    const user = this.usersDb.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Generate JWT token
    const payload = { sub: user.id, email: user.email };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: this.mapUserToDto(user),
    };
  }

  /**
   * Validate user for passport strategy
   */
  async validateUser(email: string, password: string) {
    const user = this.usersDb.findByEmail(email);
    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return null;
    }

    return user;
  }

  /**
   * Map User entity to UserDto (excluding password)
   */
  private mapUserToDto(user: any): UserDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }

  /**
   * Get user profile by ID
   */
  getUserProfile(userId: string): UserDto {
    const user = this.usersDb.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.mapUserToDto(user);
  }
}
