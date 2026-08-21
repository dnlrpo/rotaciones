import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export type RotationAlgorithm = 'round_robin' | 'greedy' | 'two_group_mix';

export interface CalculateRoundsRequest {
  tables: number;
  seats_per_table: number;
  participants: number;
  algorithm?: RotationAlgorithm;
  group1_count?: number;
  group2_count?: number;
}

export interface CalculateRoundsResponse {
  rounds: number;
  formula: string;
}

export interface GenerateRotationRequest {
  tables: number;
  seats_per_table: number;
  participants: number;
  rounds: number;
  participant_names?: string[];
  algorithm?: RotationAlgorithm;
  seed?: number;
  group1_names?: string[];
  group2_names?: string[];
  group_names?: string[];
}

export interface PairingsSummary {
  total_possible_pairs: number;
  achieved_unique_pairs: number;
  coverage_percent: number;
  total_cross_group_pairs?: number;
  achieved_cross_group_pairs?: number;
  cross_group_coverage_percent?: number;
  achieved_same_group_pairs?: number;
}

export interface TableAssignment {
  table: number;
  participants: string[];
}

export interface RoundSchedule {
  round: number;
  assignments: TableAssignment[];
}

export interface GenerateRotationResponse {
  schedule: RoundSchedule[];
  pairings_summary: PairingsSummary;
  group_membership?: Record<string, number>;
  group_names?: string[];
}

export interface ApiError {
  error: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  calculateRounds(data: CalculateRoundsRequest): Observable<CalculateRoundsResponse> {
    return this.http.post<CalculateRoundsResponse>(
      `${this.apiUrl}/rotation/calculate-rounds`, data
    ).pipe(catchError(this.handleError));
  }

  generateRotation(data: GenerateRotationRequest): Observable<GenerateRotationResponse> {
    return this.http.post<GenerateRotationResponse>(
      `${this.apiUrl}/rotation/generate`, data
    ).pipe(catchError(this.handleError));
  }

  private handleError(error: HttpErrorResponse) {
    const apiError: ApiError = error.error || {
      error: 'UNKNOWN',
      message: 'Ocurrió un error inesperado'
    };
    return throwError(() => apiError);
  }
}
